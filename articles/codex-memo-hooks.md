---
title: Codexの作業メモ更新をhooksとpre-commitで強制する
date: 2026-06-01
description: memo.mdの書き忘れを防ぐため, AGENTS.mdの指示に加えてCodex hooksとpre-commitで終了を止める仕組みを作ったメモ.
---

## 背景

Codexに実装を任せる際, 作業の経緯を残すために`memo.md`を更新する運用にしていました.

完成後の要約だけでなく, 途中で迷った点や試して捨てた案, 通した確認項目などを後から読み返すためです.

しかし, 実装やテストに集中すると最後の`memo.md`更新が抜けてしまいます. `AGENTS.md`に「作業内容は memo.md の末尾に追記すること」と書いても抜けるため, 指示文だけでなく, 書かれていなければ終了できない仕組みを入れることにしました.

全ツールの実行を`PostToolUse`で記録する方法は, コマンドの入出力ログになってしまい判断経緯が読めなくなるため採用を見送りました. また, コミット時の`pre-commit`だけでは調査や相談のメモが拾えず, 回答後では思考内容が薄れてしまいます. そのため, Codexのターンの開始と終了にhookを挟む構成にしました.

## UserPromptSubmitでメモ枠を作る

`UserPromptSubmit` hookは, ユーザーの入力がCodexに送信されるタイミングで動作します.

ここで`memo.md`の末尾に, そのターン用の枠を挿入します.

```markdown
<!-- codex-memo:pending session=... turn=... -->
- 要件: TODO
- 調査: TODO
- 設計判断: TODO
- 試行錯誤: TODO
- 実装: TODO
- 確認: TODO
- 残課題: TODO
<!-- /codex-memo:pending -->
```

開始時点で枠を作っておくことで, 終了時に今回分のメモが更新されているかを機械的に確認できます.

## Stop hookで終了を止める

`Stop` hookは, Codexが最終回答へ進む直前に動きます.

ここで`memo.md`を確認し, `pending`が残っている場合や必須項目が`TODO`のままになっている場合は終了をブロックします.

返すJSONは以下の形式です.

```json
{
  "decision": "block",
  "reason": "memo.md の今回分が未完了です。要件, 調査, 設計判断, 試行錯誤, 実装, 確認, 残課題を追記してください。"
}
```

`decision: "block"`を返すとCodexはそのまま終了できないため, `memo.md`を更新してから終了する流れになります.

## 対象のmemo.mdを限定する

最初はhook payloadの`cwd`からGitリポジトリのルートを探し, そこにある`memo.md`を対象にしていました. しかし, `memo.md`を置いていないディレクトリでCodexを起動した際にもhookが動作し, メモ作成を求めてしまいます.

そこで, 対象を`cwd`直下の`memo.md`に絞りました.

```text
<opened-folder>/memo.md
```

このファイルが存在しない場合は`UserPromptSubmit`も`Stop`も何もしません. `memo.md`を置いたプロジェクトでのみ記録を強制するようにしました.

## マーカーとステートの確認

単純に`pending`という文字列を検索するだけだと, 枠ごと消された場合に通過してしまいます.

そのため, `UserPromptSubmit`の実行時にsessionとturnをcacheに保存し, `Stop` hookでは同じsessionとturnに対応する`done`マーカーを要求するようにしました.

```markdown
<!-- codex-memo:done session=... turn=... -->
- 要件: ...
- 調査: ...
- 設計判断: ...
- 試行錯誤: ...
- 実装: ...
- 確認: ...
- 残課題: なし
<!-- /codex-memo:done -->
```

該当項目がない場合も空欄にせず, 明示的に`なし`と記入させます. 内容の質までは判定せず, 今回分の記録が存在することを確認します.

## 複数エージェント実行時の対応

複数のCodexエージェントを動かしていると, 別のエージェントが作成した`pending`を検知して自分の`Stop` hookが止まる問題が発生しました.

そこで`Stop` hook側では, 自セッションかつ自ターンの識別子に一致するブロックのみを検証するように変更しました.

```markdown
<!-- codex-memo:pending session=... turn=... -->
```

あわせてステートに`memo_required`を持たせ, 以下のように条件を整理しました.

- 今回ターンの`pending`を作成した, または既に見つけた場合は`memo_required = true`とする
- 今回ターンの`done`が既にある場合や, 古いstateで判断できない場合は強制しない

これでhook更新直後に古いstateに引っかかる問題を防ぎます.

## pre-commitでも止める

手動でコミットする際の漏れを防ぐため, `.git/hooks/pre-commit`にも検査を追加しました.

```bash
python3 scripts/codex_memo_guard.py pre-commit
```

コミット時点ではどのエージェント由来であっても未完了のメモを残したくないため, `pre-commit`では`memo.md`内のすべての`pending`を検査してコミットを止めます. 作業終了時に気づかせる`Stop` hookと, コミットを通さない`pre-commit`で役割を分けています.

## 設定ファイルへ登録する

通常版のCodexとfork版の双方で同じ設定を追加します.

```toml
[features]
hooks = true

[[hooks.UserPromptSubmit]]
[[hooks.UserPromptSubmit.hooks]]
type = "command"
command = 'python3 /path/to/scripts/codex_memo_guard.py prompt'

[[hooks.Stop]]
[[hooks.Stop.hooks]]
type = "command"
command = 'python3 /path/to/scripts/codex_memo_guard.py stop'
```

設定後, Codexの`/hooks`で登録したスクリプトを承認すると動作します.

## まとめ

記述方針は`AGENTS.md`で伝え, 未完了のまま終了できない制御をhookと`pre-commit`に任せる構成にしています.
