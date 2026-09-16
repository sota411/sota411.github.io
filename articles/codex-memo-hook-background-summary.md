---
title: Codexのmemo.md更新をStopブロックからバックグラウンド要約に変更した
date: 2026-07-08
description: Stop hookでCodexの終了を止める方式で生じた課題を解消するため, バックグラウンドの子プロセスで作業内容を要約してmemo.mdへ記録する方式に変更した記録.
---

## 背景

以前, Codexでの作業ログや判断経緯を残すため, 終了時に`memo.md`を更新させるhookを作成しました.
https://sota411.me/articles/codex-memo-hooks.html

この仕組みを運用していく中で, 以下の3つの課題が出てきました.

1. プロンプト送信ごとに`UserPromptSubmit`でテンプレートを挿入し, Codex自身に埋めさせていたため, メインエージェントのコンテキストを圧迫していた.
2. 実装についての質問や確認だけのターンでもhookが発火し, 余計な要約が増えていた.
3. 出力の最後に`memo.md`の書き込みが実行されるため, 質問への回答ではなく「memo.mdを更新した」という報告が最終出力になることがあった.

## バックグラウンドの別プロセスで要約する

課題の原因は, 作業しているメインエージェント自身に同じターン内でメモを書かせていた点にありました.

そこで, メインエージェントには`memo.md`を操作させず, `Stop` hookからバックグラウンドで別プロセスを起動して要約を書かせる方針に変更しました.

メインエージェントが`memo.md`を触らなくなるため, コンテキストの圧迫を防ぎ, 最終出力がメモ更新の報告にすり替わる事態を避けられます.

## Stop hookでターンを判定する

`Stop` hookが実行されると, まずセッションのJSONLファイルから該当ターンのレコードを切り出します.

```python
def extract_turn_slice(session_path: Path, turn_id: str) -> list[dict]:
    records, in_turn = [], False
    for line in session_path.open(encoding="utf-8"):
        record = json.loads(line)
        payload = record.get("payload")
        if record["type"] == "event_msg" and isinstance(payload, dict):
            event = payload.get("type")
            if event == "task_started" and payload.get("turn_id") == turn_id:
                in_turn, records = True, [record]
                continue
            if in_turn and event in {"task_complete", "turn_aborted"}:
                records.append(record)
                in_turn = False
                continue
        if in_turn:
            records.append(record)
    return records
```

このログを基に, ファイル変更が発生したターンかどうかを判定します. `apply_patch`やパッチ成功イベントがあれば変更ありとみなします. コマンド実行は読み取り専用コマンドの一覧と照合します.

```python
READ_ONLY_COMMANDS = {"rg", "grep", "cat", "ls", "head", "tail", "wc", "find", "jq", "stat", "diff", ...}
```

一覧にない未知のコマンドは, 余計な要約が1回増えることよりも記録漏れを防ぐことを優先し, すべて変更ありとして扱います.

質問だけで終わったターンはこの判定により要約処理がスキップされ, `memo.md`は更新されません.

## バックグラウンドプロセスの起動

変更ありと判定されたターンのみ, `subprocess.Popen`で子プロセスを起動して`Stop` hookは即座に終了します.

```python
subprocess.Popen(
    [sys.executable, __file__, "summarize", str(job_path)],
    stdin=subprocess.DEVNULL,
    stdout=log_file,
    stderr=subprocess.STDOUT,
    start_new_session=True,
)
```

起動された子プロセスは, ターンの抜粋を読み取り専用の`codex exec`に渡して要約させます.

```bash
codex exec - -C "$cwd" -s read-only --ephemeral --skip-git-repo-check \
  -c features.hooks=false -m gpt-5.5 -c 'model_reasoning_effort="low"' \
  --color never -o out.md
```

子プロセス自身が`Stop` hookを呼んでプロセスが増殖するのを防ぐため, `features.hooks=false`を指定しています. また, セッションファイルを残さないように`--ephemeral`を付けました.

## #nomemoと#memoによる制御

自動判定を上書きするため, プロンプトの指示フラグを用意しました.

- `#nomemo`：ファイル変更を伴うターンでも記録をスキップする
- `#memo`：読み取りだけのターンでも強制的に記録する
- 両方が書かれていた場合は`#nomemo`を優先する

## 動作確認

テスト用のディレクトリで, `DEFAULT_TIMEOUT`を30から60に変更する想定の抜粋データを`summarize`に直接渡して動作を確認しました.

```markdown
## 2026-07-08 06:45 - Codex turn e2e-turn
<!-- codex-memo:done session=e2e-session turn=e2e-turn -->
- 要件・完了条件: `config.py` の `DEFAULT_TIMEOUT` を `30` から `60` に変更し, 関連テストも修正すること.
- 調査ログ: `rg -n "DEFAULT_TIMEOUT" src tests` を実行し, `src/config.py:12` と `tests/test_config.py:8` の参照を確認した.
- 判断までの経緯: 検索結果で定数定義と期待値テストの2箇所だけが示されたため, 両方を同じ `60` に更新する方針を選んだ.
- 実装・変更内容: `src/config.py` の `DEFAULT_TIMEOUT = 30` を `60` に変更し, `tests/test_config.py` の期待値も `60` に変更した.
- 確認結果: `python3 -m pytest tests/test_config.py -q` を実行し, `1 passed in 0.02s` を確認した.
- 残課題・次回引き継ぎ: 抜粋内では追加の失敗テストや未対応ファイルは示されておらず, 指定範囲の変更と確認は完了している.
<!-- /codex-memo:done -->
```

あわせて23本のユニットテストを実行し, 以下の項目を確認しました.

- `--ephemeral`によりセッションファイルが増加しないこと
- 同じターンで2回`Stop`が呼ばれても要約プロセスが重複して起動しないこと
- `pre-commit`の検証が新旧どちらのフォーマットでも通ること

## まとめ

メインエージェントを終了させずに書かせる方式から, 別プロセスをバックグラウンドで動かして書かせる方式へ移行しました.

現在の課題として, バックグラウンドの要約処理が失敗した際にメインエージェントやユーザーへ通知されないため, `~/.cache/codex-memo-guard/logs/`のログを見に行かないと記録漏れに気づけない点があります.
