---
title: Codexのmemo.md強制をblockからバックグラウンド要約に作り直した
date: 2026-07-08
description: Stop hookでmemo.md未完了ならCodexを終了させない仕組みを, 運用後に出た問題をきっかけにバックグラウンド要約方式へ作り直した記録です.
---

## 背景

以前, Codexの`memo.md`書き忘れを止めるために, `UserPromptSubmit`でメモ枠を作り, `Stop`で未完了なら`decision: "block"`を返す仕組みを作った. 経緯は前の記事に書いた.

これはよく効いた. `memo.md`が空のまま終わることはなくなった.

ただし, しばらく使い続けると別の問題が積み上がってきた. 今回はその問題を潰すために, 仕組みをほぼ作り直した話である.

## 運用して出てきた4つの問題

1つ目, 毎ターン`UserPromptSubmit`でテンプレを注入し, それをCodex自身が埋めるので, 会話のcontextが確実に太る. 8項目のテンプレは短くない.

2つ目, 質問に答えるだけの軽いターンでも同じテンプレが挿入される. `memo.md`があるフォルダにいる限り, 内容を見ずに毎回発火する.

3つ目, `Stop`のblockのせいで, ターンの最後に必ず`memo.md`編集が起きる. 本来の最終回答の後に, もう一往復メモ編集のやり取りが挟まる形になっていた.

4つ目が一番気になった. `memo.md`を書くのはCodex自身だから, 「これから書く」と決めた瞬間から, 作業の最終出力が実質「memo.md を書いたこと」になる. 何かを直したセッションでも, 最後に見えるのはmemo編集のdiffだった.

## 誰が書くかを変える

4つとも根っこは同じだった. 作業しているagent自身に, 同じターンの中でメモを書かせていたことである.

そこで方針を変えた. メインのagentは`memo.md`を一切触らない. 代わりに, `Stop` hookがターン終了後にバックグラウンドで別プロセスを起動し, そちらが判断ログを書く.

メインのagentから見ると, `memo.md`はもう存在しないファイルと同じになる. contextも圧迫しないし, 最終回答が「メモを書いたこと」にすり替わることもない.

## Stop hookでターンを分類する

`Stop`はまずセッションのJSONLから, 今回のturnに対応する行を切り出す. `task_started`から`task_complete`か`turn_aborted`までがそのturnの範囲になる.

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

このスライスを見て, ファイルを変えたターンかどうかを判定する. `apply_patch`やパッチ成功イベントがあれば即座に「変更あり」. コマンド実行は`cat`や`rg`のような読み取り専用コマンドの一覧と照合し, それ以外は変更ありとみなす.

```python
READ_ONLY_COMMANDS = {"rg", "grep", "cat", "ls", "head", "tail", "wc", "find", "jq", "stat", "diff", ...}
```

ここで迷ったのは, 一覧にないコマンドをどちらに倒すかである. 記録漏れの方が, 余計な要約1回より困る. なので未知のコマンドは全部「変更あり」に倒した. 分類ミスが疑わしければ, あとでリストに足せばいい話にした.

質問だけで終わったターンはここでスキップされ, `memo.md`には何も起きない.

## バックグラウンドの要約プロセス

変更ありと判定されたターンだけ, `subprocess.Popen`で別プロセスを起動して即座に`Stop`は終わる.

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

`features.hooks=false`を付けたのは, この子プロセス自身が自分の`Stop` hookを再度呼んで無限に増殖するのを防ぐためである. `--ephemeral`でセッションファイルも残さない.

出てきた要約は, 旧実装と同じ8項目ではなく6項目にした. 「候補と選定理由」と「試行錯誤」を「判断までの経緯」に畳んだだけなので, 前に書いた`memo.md`の8項目ブロックも検証はそのまま通る.

要約が20文字未満の項目を含んでいたり, プレースホルダのままだったりしたら, 1回だけ言い直しを頼み, それでも足りなければ書き込まずに失敗として記録する. 失敗を握りつぶさないのは, 前回と同じ考えのままである.

## モデル選びで詰まった話

要約用のモデルは安いものを使いたかった. `gpt-5.1-codex-mini`を試したら, こう返ってきた.

```text
ERROR: {"type":"error","status":400,"error":{"type":"invalid_request_error",
"message":"The 'gpt-5.1-codex-mini' model is not supported when using Codex with a ChatGPT account."}}
```

`gpt-5.5-codex-mini`も同じ理由で弾かれた. ChatGPTアカウント経由だとmini系がそもそも使えないらしい. 結局`gpt-5.5`に`model_reasoning_effort="low"`を足す形に落ち着いた. 実際に1ターン分の要約を回すと, 3,000〜3,200トークン程度で6項目が埋まった.

## `#nomemo`と`#memo`で例外を作る

自動判定だけに頼ると, 「これは記録したくない」も「これは軽いけど残したい」も拾えない.

ユーザープロンプトに`#nomemo`があれば, ファイルを変えたターンでも記録をスキップする. `#memo`があれば, 読み取りだけのターンでも強制的に記録する. 両方書かれていたら`#nomemo`を優先させた.

## `trusted_hash`は手で書けない

hookの中身を変えたので, `config.toml`の`[hooks.state]`にある`trusted_hash`も更新が要ると思っていた.

sha256でコマンド文字列やスクリプトファイルを何通りか試したが, どれも一致しなかった. Codexバイナリの中の文字列を見ると, hookの信頼確認は起動時のreview画面を通す前提の作りらしい. 結局, 次に`codex`を起動したときのhooks review画面で承認すれば, Codex側が`trusted_hash`を書き換える, という理解で済ませた. 手で埋めるのはやめておいた.

## 実際に動かして確認したこと

テスト用のフォルダで, `DEFAULT_TIMEOUT`を30から60に変えるという想定の抜粋を`summarize`に直接渡してみた.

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

セッションファイルが増えていないこと(`--ephemeral`が効いていること), 同じturnで2回`Stop`が呼ばれても要約プロセスが2度起動しないこと, `pre-commit`検証が新旧どちらのブロックにも通ることも, ユニットテスト23本と合わせて確認した.

## やってみて分かったこと

前回の設計は「書かせて, 書いていなければ止める」だった. 今回は「書かせず, 後から別プロセスに書かせる」に変えた. 強制する対象がagentからプロセスに移っただけとも言えるが, 効果は結構違う. 会話は太らないし, 質問しかしていないターンでmemo.mdの心配をしなくてよくなった.

一方で, バックグラウンド要約が失敗しても, メインの作業には何も返ってこない. ログを見に行かない限り, 記録が漏れていることに気づけない. その意味で, 前回の「その場で止める」設計にも良さはあった. 今回はログを`~/.cache/codex-memo-guard/logs/`に残す形で妥協したが, ここは正直, 気づきやすさを多少犠牲にしている.
