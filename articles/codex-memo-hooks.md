---
title: Codexの作業メモ更新をhooksとpre-commitで強制する
date: 2026-06-01
description: memo.mdの書き忘れを防ぐため, Codex hooksとpre-commitで検査して終了を止める仕組みを作ったメモ.
---

## 背景と最初の検討

Codexに実装を任せる際, 作業の経緯を残すために`memo.md`を更新する運用にしていた.

残したいのは, 途中で迷ったことや試して捨てた案, どの確認を通したかといった判断の経緯である. 後から作業を振り返る時に役立つからだ.

しかし, 実装やテストに集中すると最後の`memo.md`更新が抜けてしまう. `AGENTS.md`に「作業内容は memo.md の末尾に追記すること」と書いても抜け落ちた. 指示文は作業方針を伝えるには便利だが, 忘れた時に自動で止めてはくれない. 書かれていなければ終了できない仕組みが必要だった.

`PostToolUse` hookですべてのツール実行を記録する案も考えたが, すぐにやめた. コマンドの入出力をそのまま書き込むと単なる実行ログになり, 後から読みたい判断の経緯が埋もれてしまうからだ.

コミット時の`pre-commit`だけで止める案も, 相談や調査のメモが抜け落ちる上に, 最終回答の後では途中の思考が薄れてしまうため見送った. そこで, Codexのターン開始時に枠を作り, 終了時に内容を検査する構成にした.

## 開始時に枠を作り, 終了時に止める

ターンの開始には`UserPromptSubmit` hookを使う. ユーザーの入力がCodexに送られるタイミングで, `memo.md`の末尾に今回ターン用の枠を挿入する.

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

枠の中身はこの時点では`TODO`でよい. 開始時に今回の枠を確実に作っておくことで, 終了時に今回分のメモが更新されたかを機械的に確認できる.

終了の制御には, Codexが最終回答へ進む直前に動く`Stop` hookを使う. `memo.md`を確認し, `pending`が残っている場合や必須項目が`TODO`のまま放置されている場合は終了をブロックする.

返すJSONは以下の形式にした.

```json
{
  "decision": "block",
  "reason": "memo.md の今回分が未完了です。要件, 調査, 設計判断, 試行錯誤, 実装, 確認, 残課題を追記してください。"
}
```

`decision: "block"`を返すとCodexはそのまま終了できないため, 指摘された項目を埋めてから再度終了する流れになる.

## 対象ファイルの限定とマーカー検査

最初の実装では, hook payloadの`cwd`からGitリポジトリのルートを探し, そこにある`memo.md`を対象にしていた. ただ, `memo.md`を置いていないフォルダでCodexを開いた時までhookが動き, メモ作成を求めて邪魔になった.

そこで, 対象を`cwd`直下の`memo.md`に絞った.

```text
<opened-folder>/memo.md
```

このファイルが存在しない場合, `UserPromptSubmit`も`Stop`も何もしない. メモを置いたプロジェクトでのみ記録を強制し, 置いていない場所では通常通りCodexを使えるようにした.

また, 単純に`pending`という文字列の有無を調べるだけだと, 枠ごと消された場合に通過してしまう. そのため, `UserPromptSubmit`実行時にsessionとturnをcacheに保存し, `Stop` hookでは対応する`done`マーカーを要求するようにした.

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

該当する項目がない場合も空欄にはさせず, 明示的に`なし`と書かせる. 内容の質まで判定しようとすると壊れやすい採点器になるため, 今回分の記録が存在し, 空欄や`TODO`が残っていないことの検査に留めた.

## 別エージェントのpendingで止まる問題

運用を続ける中で, 複数のCodexエージェントを動かしている時に問題が出た. あるエージェントが作った`pending`を別エージェントの`Stop` hookが検知して止まってしまい, 自分の作業は書き終わっているのに他ターンの未完了枠に巻き込まれて終了できなくなった.

そこで`Stop` hookでは, 自セッションかつ自ターンの両方に一致するブロックのみを検証するように変更した.

```markdown
<!-- codex-memo:pending session=... turn=... -->
```

この修正の途中で, 旧実装の`UserPromptSubmit`がstateだけを保存し, 実際には枠を作っていなかったケースで, 新しい`Stop` hookが「今回ターンのメモ枠がない」と判定して止まる問題にも遭遇した.

これを防ぐため, stateに`memo_required`を持たせて条件を整理した.

- 今回ターンの`pending`を作った, または既に見つけた場合は`memo_required = true`とする
- 今回ターンの`done`が既にある場合や, 古いstateで判断できない場合は強制しない

これで, hookを更新した直後に古いstateを拾って止まる挙動を避けられる.

## コミット前の検査と設定

Codex終了時のブロックに加え, 手動でコミットする際の漏れを防ぐ安全網として`.git/hooks/pre-commit`にも検査を入れた.

```bash
python3 scripts/codex_memo_guard.py pre-commit
```

`Stop` hookは作業中のエージェント自身に自ターンの記録を促すため, 自セッションと自ターンのブロックを検査する. 一方で`pre-commit`では, コミット時点で未完了のメモを残したくない. そのため, どのエージェント由来であっても対象の`memo.md`内に残るすべての`pending`を検査してコミットを止める.

設定は, 通常版とカスタム版の両方のconfigに同じhookを登録した.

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

設定後, Codexの`/hooks`で登録スクリプトを承認すれば動作する. 承認の手間はあるが, ライフサイクルに任意のスクリプトを差し込む仕組みである以上, 勝手に動かない方が安全である.

## やってみて分かったこと

メモを残すだけなら全コマンドの自動ログを吐き出す方が簡単だった. だが欲しかったのは後から読める作業記録だったので, 手間をかけてでも要件や試行錯誤を書かせる形にした.

方針は`AGENTS.md`で伝え, hookで枠の存在と未記入を検査する. この分担にしてから, 書くつもりだったメモが抜け落ちる余地が減った.
