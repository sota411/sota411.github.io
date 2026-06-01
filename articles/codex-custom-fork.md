---
title: Codexの選択UIを自分用にforkしてcodex-customにした
date: 2026-06-01
description: Plan Mode の選択肢数を変えたくて Codex CLI を fork し, 通常版と分けて codex-custom として起動できるようにした記録です.
---

## きっかけ

Codex の Plan Mode で確認を求められるとき, もともとの選択UIは「3つの選択肢 + 自由記述」を前提にしていた.

普段の使い方では, 3択だと少し狭いと感じることがあった. 実装方針を選ぶ場面では, 「推奨案」「保守的な案」「速い案」だけでなく, もう一つくらい現実的な候補を並べたい. 逆に, いつも20個出したいわけではない.

最初はプロンプト側で「4択で出して」と書けば済むかとも思った. しかし, UIとして扱う選択肢数は tool schema と実行時バリデーションにも関わる. モデルへのお願いだけで揃えるより, クライアント側の仕様として持った方が失敗が見えやすい.

そこで, Codex CLI を自分用に fork して, `request_user_input` 周りを変えることにした.

## 変えたこと

既定の表示は `4択 + Custom answer` にした.

自由記述欄は, モデルに `isOther` のような特別な選択肢を書かせるのではなく, クライアント側で自動追加する形にした. モデルが毎回同じルールを守ることに期待するより, UI側で固定した方が分かりやすい.

選択肢数は config で変えられる.

```toml
[tools.experimental_request_user_input]
default_options_count = 4
max_questions = 3
```

`default_options_count` は通常選択肢の数で, `max_questions` は1回の確認UIに出せる質問数の上限である.

例えば, たくさん候補を見たいときだけ次のようにできる.

```toml
[tools.experimental_request_user_input]
default_options_count = 20
max_questions = 3
```

ただし, `0` は通さない. 選択肢数や質問数上限が0だと UI として意味がないので, schema と実行時バリデーションの両方で失敗させるようにした.

## 通常版を置き換えなかった理由

最初は, ビルドしたバイナリをそのまま `codex` として使えばよいとも考えた.

ただ, 自分用 fork は実験的な変更を入れる. 公式版の Codex と設定, 履歴, 認証情報が混ざると, 問題が起きたときに切り分けづらい. 特に `~/.codex/config.toml` は普段使いの設定が入っているので, ここを壊すと作業全体に響く.

そこで, fork 版は `codex-custom` という別名で置くことにした.

```bash
ln -sf /home/sota411/Documents/project/codex-choice-ui-fork/codex-rs/target/debug/codex ~/.local/bin/codex-custom
```

さらに, `CODEX_HOME` も分けた.

```bash
CODEX_HOME="$HOME/.codex-custom" codex-custom
```

これで通常版は `~/.codex`, fork 版は `~/.codex-custom` を見る. 同じ Codex でも, 設定と履歴の置き場を分けることで戻しやすくした.

## alias ではなく function にした

普段は `cdxyolo` という zsh のショートカットで Codex を起動していた.

最初の `cdxyolo` は alias だった. alias は短いコマンドを固定するには便利だが, `-f` が付いたときだけ fork 版に切り替えるような分岐には向いていない.

そのため, `cdxyolo` を shell function に変えた.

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

これで, いつもの作業は `cdxyolo`, fork 版を使いたいときだけ `cdxyolo -f` にできる.

コマンドを完全に別名にしてもよかったが, 使い分けたい場面は「今日だけ fork 版を使う」くらいの軽さだった. そのため, 普段の入口は変えず, `-f` だけを分岐にした.

## symlink が古い作業ディレクトリを見ていた

途中で気づいた問題がある.

`codex-custom` の symlink が, 公開用 fork の `codex-choice-ui-fork` ではなく, 作業途中に使っていた別ディレクトリを指していた.

```text
~/.local/bin/codex-custom
-> /home/sota411/Documents/project/codex-custom/codex-rs/target/debug/codex
```

この状態だと, GitHub 側の fork を更新しても, 手元の `codex-custom` には反映されない. 「コードは更新したのに, 使っているバイナリは古い」という一番分かりづらい状態になる.

そのため, 今後は `codex-choice-ui-fork` を正とし, build 後の symlink もこの repo の成果物を見るようにした.

```bash
ln -sf /home/sota411/Documents/project/codex-choice-ui-fork/codex-rs/target/debug/codex ~/.local/bin/codex-custom
```

## 公式版の更新に追従する

fork した時点で, 公式 Codex の更新をどう取り込むかという問題が出る.

完全に手でやるなら, `openai/codex` を fetch して merge し, conflict を直して build すればよい. ただ, 毎回それを思い出すのは面倒である.

そこで, GitHub Actions で upstream 追従用の PR を作るようにした.

workflow がやることは次の通り.

- `openai/codex` の `main` を fetch する
- fork 側の `main` に merge する
- `request_user_input` 周りのテストを実行する
- `cargo build --bin codex` を実行する
- 通れば `bot/upstream-sync` から PR を作る

ただし, GitHub-hosted Actions では手元の `~/.local/bin/codex-custom` は更新できない. GitHub の runner は自分のPCではないので, ローカルの symlink やバイナリには触れない.

そのため, PR を merge した後だけ手元で build する.

```bash
git pull
cd codex-rs
cargo build --bin codex
ln -sf /home/sota411/Documents/project/codex-choice-ui-fork/codex-rs/target/debug/codex ~/.local/bin/codex-custom
codex-custom --version
```

ここは割り切った. PR 作成とテストまでは自動化し, 自分のPCに反映する最後の一歩だけは手元で実行する.

## 作ってみて

今回の fork は, 大きな機能追加というより, 自分が毎日使う道具の角を削る作業だった.

選択肢を4つにしたこと自体は小さい. ただ, それを config で変えられるようにし, 通常版と分離し, `cdxyolo -f` で自然に起動できるようにしたことで, 実験版として使いやすくなった.

公式版を直接上書きしなかったのは正解だった. 便利にしたい部分と, いつでも戻れる安全な逃げ道は分けておいた方がよい.
