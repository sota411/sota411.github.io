---
title: Codexのmemo.md強制をblockからバックグラウンド要約に作り直した
date: 2026-07-08
description: Stop hookでCodexの終了を止める方式で起きていたコンテキスト圧迫や最終出力のすり替わりを解消するため, バックグラウンドの子プロセスで要約してmemo.mdを更新する方式に作り直した記録.
---

## 背景

以前, Codexでの作業ログや判断の経緯を残すため, 終了時に`memo.md`を更新させるhookを作成した.
https://sota411.me/articles/codex-memo-hooks.html

アイデア自体はよかったものの, しばらく使い続けると作業の邪魔になる場面が目立ってきた.

特に困ったのは, 質問への回答を求めてプロンプトを送信したのに, 出力の最後に`memo.md`の書き込みが起きて「memo.mdを更新した」という報告で終わってしまうことだった. 回答を確認したいのにメモ更新の報告で返されるのは使い勝手が悪い.

ほかにも, 送信ごとに`UserPromptSubmit`でテンプレを注入してCodex自身に埋めさせていたためメインエージェントのコンテキストを圧迫していたことや, 簡単な質問や確認だけのターンでもhookが発火して余計な要約が増える問題もあった.

## 誰が書くかを変える

出てきた課題に共通していた原因は, 作業しているエージェント自身に, 同じターンの中でメモを書かせていたことだった.

そこで方針を変え, メインのエージェントは`memo.md`に一切触らず, `Stop` hookがバックグラウンドで別プロセスを起動し, そのプロセスで要約を書き込む仕組みにした.

メインのエージェントからテンプレートを渡してメモを記入させる処理を外したことで, メモ書きによるコンテキスト圧迫を抑え, 最終的な回答がメモ更新の報告にすり替わるのを防げる.

## Stop hookでターンを分類する

`Stop` hookが呼ばれると, まずセッションのJSONLファイルから該当ターンの行を切り出す. `task_started`から`task_complete`または`turn_aborted`までが1ターンの範囲になる.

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

このログを基に, ファイルを変更したターンかどうかを判定する. `apply_patch`やパッチ成功イベントがあれば変更ありとみなす. コマンド実行は読み取り専用コマンドの一覧と照合する.

```python
READ_ONLY_COMMANDS = {"rg", "grep", "cat", "ls", "head", "tail", "wc", "find", "jq", "stat", "diff", ...}
```

一覧にない未知のコマンドをどう扱うかは迷ったが, 記録漏れの方が余計な要約1回より困るため, 未知のコマンドはすべて変更ありとして扱うことにした. 分類ミスが気になれば後からリストへコマンドを足せばよい.

質問だけで終わったターンはこの判定でスキップされ, `memo.md`は更新されない.

## バックグラウンドの要約プロセス

変更ありと判定されたターンのみ, `subprocess.Popen`で別プロセスを起動して即座に`Stop` hookを終了させる.

```python
subprocess.Popen(
    [sys.executable, __file__, "summarize", str(job_path)],
    stdin=subprocess.DEVNULL,
    stdout=log_file,
    stderr=subprocess.STDOUT,
    start_new_session=True,
)
```

起動された子プロセスは, ターンの抜粋を読み取り専用の`codex exec`に渡して要約させる.

```bash
codex exec - -C "$cwd" -s read-only --ephemeral --skip-git-repo-check \
  -c features.hooks=false -m gpt-5.5 -c 'model_reasoning_effort="low"' \
  --color never -o out.md
```

子プロセス自身が自分の`Stop` hookを呼んで無限に増殖するのを防ぐため, `features.hooks=false`を指定した. セッションファイルが無駄に残らないよう`--ephemeral`も付けている.

## #nomemoと#memoで例外を作る

自動判定だけに頼ると個別の事情に対応しきれないため, プロンプトにフラグを書いて判定を上書きできるようにした.

- `#nomemo`: ファイルを変更したターンでも記録をスキップする
- `#memo`: 読み取りだけのターンでも強制的に記録する
- 両方書かれていた場合は`#nomemo`を優先する

## 実際に動かして確認したこと

テスト用のフォルダで, `DEFAULT_TIMEOUT`を30から60に変える想定の抜粋データを`summarize`に直接渡して動作を確認した.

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

セッションファイルが増えていないこと, 同じターンで2回`Stop`が呼ばれても要約プロセスが重複起動しないこと, `pre-commit`検証が新旧どちらのフォーマットでも通ることも, ユニットテスト23本と合わせて確認した.

## やってみて分かったこと

メインエージェントに書かせずに後から別プロセスで書かせる設計に変えたことで, メインのエージェント自身がメモ更新に巻き込まれる動きはなくなった.

ただ, バックグラウンドの要約処理が失敗してもメインエージェントや自分には通知されないため, ログを見に行かないと記録漏れに気づけない問題が残っている. 目の前で確実に止めて書かせていた前のblock設計なら終了時にすぐ気づけたため, その点では前回の仕組みにも良さがあった. 今回はログを`~/.cache/codex-memo-guard/logs/`に残す運用にした.
