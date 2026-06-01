---
title: Codexの作業メモ漏れをhooksで止めるようにした
date: 2026-06-01
description: AGENTS.md だけでは memo.md の記録漏れを防げなかったので, Codex hooks と pre-commit で作業メモを強制するようにした記録です.
---

## 背景

Codex に実装を任せるとき, 後から「なぜその設計にしたのか」を追えるように `memo.md` を残す運用にしていた.

残したかったのは, 完成後の要約だけではない. 途中で迷ったこと, 試したけれど捨てた案, どこを根拠に判断したのか, どの確認を通したのかを残したかった.

ところが, 実際には漏れた. 実装やテストに集中していると, 最後の `memo.md` 更新が抜ける.

`AGENTS.md` には「作業内容は memo.md の末尾に追記すること」と書いていた. それでも抜けた. これはエージェントが悪いというより, 文章の指示だけで「絶対にやる」を実現しようとしたのが弱かった.

## AGENTS.md だけでは強制にならない

`AGENTS.md` は方針を書く場所としては便利である.

例えば, どんな粒度で記録するか, どの言語で返すか, commit 前に何を見るか, というような作業方針を書くには向いている.

ただし, `AGENTS.md` は検査機構ではない. Codex が忘れた場合に自動で止める力はない.

そこで, 「書いてほしい」ではなく, 「書いていなければ終了できない」に寄せることにした.

## 最初に考えた案

まず考えたのは, 全 tool 実行を `PostToolUse` hook で記録する方法だった.

しかし, これはすぐにやめた. 全コマンドの入出力を `memo.md` に流すと, メモではなくログになる. 後から読みたいのは, コマンド列そのものではなく, 何を試し, 何を判断したかである.

次に考えたのは, commit 時だけ `pre-commit` で止める方法だった.

これも足りない. commit しない相談や調査でもメモは残したいし, Codex が最終回答を出した後に止めても遅い. その時点で文脈が少し薄れる.

最終的に, Codex の turn 開始と終了に hook を入れる形にした.

## UserPromptSubmit でメモ枠を作る

`UserPromptSubmit` hook は, ユーザーの入力が Codex に送られるタイミングで動く.

ここで `memo.md` に今回分の枠を作る.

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

この時点では中身は `TODO` でよい. 大事なのは, 作業が始まった時点で「今回の枠」が存在することである.

最初に枠を作っておくと, 終了時に「書き忘れたかどうか」を機械的に見られる. 人間の記憶に頼らない.

## Stop hook で終了を止める

`Stop` hook は, Codex が最終回答へ進む直前に動く.

ここで `memo.md` を見て, `pending` が残っていたり, 必須項目が `TODO` のままだったりしたら止める.

返す JSON はこの形にした.

```json
{
  "decision": "block",
  "reason": "memo.md の今回分が未完了です。要件, 調査, 設計判断, 試行錯誤, 実装, 確認, 残課題を追記してください。"
}
```

`Stop` hook の `decision: "block"` は, ユーザー入力を拒否するというより, Codex に続きをやらせるための仕組みとして使える. つまり, メモが未完了なら「もう一度 memo.md を書いてから終わる」という流れに戻せる.

## pending を消すだけでは通さない

単純に `pending` という文字が残っているかだけを見ると, 雑に消せば通ってしまう.

そこで, `UserPromptSubmit` の時点で session と turn を `~/.cache/codex-memo-guard` に保存するようにした.

`Stop` では, 同じ session/turn の `done` マーカーを要求する.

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

項目は空欄にしない. 該当しないものは `なし` と書く. これで, 本当に何もないのか, 書いていないだけなのかを分けられる.

完全に内容の質まで判定するわけではない. そこまで hook にやらせると, 今度は壊れやすい採点になる. 今回は「最低限, 今回分の記録が存在すること」を確実にする線にした.

## pre-commit でも止める

Codex の終了時に止めても, 手動で commit する場面はある.

そこで, `.git/hooks/pre-commit` にも同じ検査を入れた.

```bash
python3 scripts/codex_memo_guard.py pre-commit
```

未完了の `pending` が残っていれば commit を止める. これは最後の網である.

`Stop` hook は作業終了前に気づくためのもの. `pre-commit` はそれでも漏れたときに commit を止めるためのもの. 役割を分けた.

## 通常版とカスタム版の両方に入れた

最初は `codex-custom` にだけ hook を入れるつもりだった.

ただ, 実際には通常版の Codex でも作業する. 片方だけに hook を入れると, 通常版で作業したときにまた記録漏れが起きる.

そのため, `~/.codex/config.toml` と `~/.codex-custom/config.toml` の両方に同じ hook を入れた.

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

hook は設定しただけでは動かないことがある. 新しい hook や変更された hook は, Codex の `/hooks` で信頼する必要がある.

この確認があるのは面倒にも見えるが, 任意のスクリプトを lifecycle に差し込む仕組みなので, 勝手に動かない方がよい.

## やってみて分かったこと

メモを残すという目的だけなら, もっと雑に自動ログを吐くこともできる.

ただ, 自分が欲しかったのはログではなく, 後から読める作業記録だった. そのため, 全 tool 実行を保存するのではなく, Codex に要件, 調査, 設計判断, 試行錯誤, 実装, 確認, 残課題を書かせる形にした.

`AGENTS.md` は「どう書くか」を伝える場所として残す. hook は「書かずに終われない」ようにする場所として使う.

文章の指示と機械的な検査を分けたことで, 運用がかなりはっきりした.
