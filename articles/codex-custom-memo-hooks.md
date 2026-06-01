---
title: Codexを自分用に改造して作業メモをhooksで強制した
date: 2026-06-01
description: Codex CLI を自分用に fork し, codex-custom として通常版から分離しつつ, hooks で memo.md の記録漏れを防ぐようにした記録です.
---

## 何を作ったか

OpenAI Codex CLI を自分用に fork し, `request_user_input` の選択UIを自分の使い方に合わせて調整した.

もともとの Plan Mode の選択UIは, 3つの選択肢と自由記述を前提にしていた. 自分の使い方では, もう少し選択肢を多く出したい場面が多かったので, 既定を `4択 + Custom answer` に変えた.

さらに, config で通常選択肢数と質問数上限を変えられるようにした.

```toml
[tools.experimental_request_user_input]
default_options_count = 4
max_questions = 3
```

これで, 普段は4択で使い, 必要なときだけ `default_options_count = 20` のように増やせる. ただし, 0個のように意味のない値は通さず, schema と実行時バリデーションの両方で失敗させるようにした.

## 通常版と分けた理由

最初は通常の `codex` をそのまま置き換えればよいとも考えた. ただ, 自分用改造版は実験的な変更を入れるので, いつも使う公式版の設定や履歴と混ざると戻しづらくなる.

そこで, ビルドしたバイナリは `codex-custom` として置き, 通常版とは別名で起動することにした.

```bash
ln -sf /path/to/codex-choice-ui-fork/codex-rs/target/debug/codex ~/.local/bin/codex-custom
```

さらに, `CODEX_HOME` も分けた.

```bash
CODEX_HOME="$HOME/.codex-custom" codex-custom
```

これにより, 通常版は `~/.codex`, 自分用改造版は `~/.codex-custom` を使う. config, hooks, 履歴, 認証まわりを混ぜないための分離である.

## `cdxyolo -f` で切り替える

普段は `cdxyolo` という zsh のショートカットで Codex を起動している. その流れは崩したくなかったので, `cdxyolo -f` のときだけ自分用改造版を起動する shell function にした.

考え方は次のような形である.

```zsh
cdxyolo() {
  if [ "$1" = "-f" ]; then
    shift
    CODEX_HOME="$HOME/.codex-custom" codex-custom "$@"
  else
    codex "$@"
  fi
}
```

`cdxyolo` は今まで通り通常版, `cdxyolo -f` は fork 版という切り替えになる. 使い分けがコマンド名ではなくオプションで済むので, 日常の流れをあまり変えずに済んだ.

## 作業メモ漏れの問題

この改造作業では, 要件や試行錯誤を `memo.md` に残す運用にしていた. しかし, 実際には実装やテストに集中すると, メモ追記が後回しになって漏れることがあった.

`AGENTS.md` に「memo.md に追記する」と書くだけでは, これは強制にならない. ただの指示なので, エージェントが忘れるとそのまま終わってしまう.

そこで, Codex の lifecycle hooks を使って, 作業開始時と終了時に機械的なチェックを入れることにした.

## UserPromptSubmit と Stop hook

今回使ったのは主に2つの hook である.

- `UserPromptSubmit`: ユーザーの依頼が送られた直後に動く
- `Stop`: Codex が返答を終える直前に動く

`UserPromptSubmit` では, `memo.md` に今回分のテンプレートを追加する.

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

`Stop` では, この `pending` ブロックが残っていないかを見る. 未記入の項目がある場合や, `pending` のままになっている場合は, Codex に次のような継続理由を返す.

```json
{
  "decision": "block",
  "reason": "memo.md の今回分が未完了です。各項目を埋めてから終了してください。"
}
```

`Stop` hook の `decision: "block"` は, 処理を完全に失敗させるというより, Codex に「もう一度続きとして作業せよ」と伝えるために使える. そのため, メモを書き忘れたまま最終回答へ進みにくくなる.

## pending を消すだけでは通さない

単に `pending` という文字を消すだけで通ってしまうと, 強制力が弱い.

そのため, `UserPromptSubmit` の時点で session と turn の情報を `~/.cache/codex-memo-guard` に保存し, `Stop` 時には同じ session/turn の `done` マーカーがあることも見るようにした.

完了時は, ブロックを次のように変える.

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

該当しない項目は空欄にせず, `なし` と書く. これで, 「何もなかった」のか「書き忘れた」のかを区別できる.

## commit 前にも止める

Codex hook だけでは, 手動で commit したときの漏れまでは拾えない. そこで, `.git/hooks/pre-commit` にも同じ検査を入れた.

```bash
python3 scripts/codex_memo_guard.py pre-commit
```

これにより, `memo.md` に未完了の `pending` が残っている状態では commit できない. Codex の終了前と Git の commit 前の両方で止めるので, メモ漏れに気づきやすくなった.

## 通常版にも hook を入れた

最初は `codex-custom` だけに hook を入れるつもりだった. しかし, 実際には通常版の Codex でも作業する. 片方だけに入れると, 通常版で作業したときにまた漏れる.

そのため, `~/.codex/config.toml` と `~/.codex-custom/config.toml` の両方に同じ hook を設定した.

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

hook は初回や変更後に Codex の `/hooks` で信頼する必要がある. ここを通さないと, 設定を書いても実行されない.

## 公式版への追従

fork を作ると, 次に問題になるのは公式 Codex の更新である. 公式に新しい変更が入るたびに, 手元で毎回 upstream を確認して merge するのは面倒である.

そこで, GitHub Actions で upstream 追従 PR を作る workflow も追加した.

workflow がやることは次の通りである.

- 毎日または手動で `openai/codex` の `main` を取得する
- fork 側の `main` に merge する
- request_user_input 系のテストと config schema テストを実行する
- `cargo build --bin codex` を実行する
- 通れば `bot/upstream-sync` から PR を作る

一方で, 手元の `codex-custom` バイナリ更新までは GitHub-hosted Actions ではできない. GitHub の runner から, 自分のPC上の `~/.local/bin/codex-custom` を直接書き換えることはできないためである.

そのため, PR を merge した後は手元で次を実行する.

```bash
git pull
cd codex-rs
cargo build --bin codex
ln -sf /path/to/codex-choice-ui-fork/codex-rs/target/debug/codex ~/.local/bin/codex-custom
codex-custom --version
```

upstream 取り込みまでは自動化し, ローカルバイナリの反映だけは自分で行う. ここは責務を分けた.

## 作ってみて

今回の改造は, 大きな機能を足すというより, 自分の作業の癖に合わせて Codex を扱いやすくする作業だった.

選択肢数を変えられるようにしたことよりも, 通常版と自分用版を分離したこと, そしてメモ記録を hook で強制したことの方が運用上は大きい.

`AGENTS.md` は方針を書く場所として便利だが, 絶対に守りたいことは hook や Git hook で検査した方がよい. 文章の指示と機械的な検査を分けることで, エージェントに任せる部分と, 失敗させる部分を切り分けられた.
