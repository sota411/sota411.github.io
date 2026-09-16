---
title: Codexの選択UIを4択にするためforkしてcodex-customを作った
date: 2026-06-01
description: Codex CLIの選択UIを4択と自由記述に変更し, 通常版と分けてcodex-customとして動かすまでの手順.
---

## きっかけ

CodexのPlan Modeを使うと, 確認用の選択肢として「3つ + 自由記述」が表示される.

これが地味に足りなかった. 実装方針を選ぶ際に「推奨案」「保守的な案」「速い案」を並べると, もう一つの現実的な案が自由記述へ流れてしまう. かといって毎回大量の選択肢が欲しいわけでもない.

最初はプロンプトに「4択で出して」と書けば済むと思っていた. しかし選択肢の数はtool schemaや実行時のバリデーションにも定義されている. モデルへの指示だけで合わせようとすると, 失敗した際にどこで弾かれたのか切り分けが難しくなる.

そこでCodex CLIをforkし, `request_user_input` 周りを修正することにした.

## 変更した内容

既定のUIを「4択 + Custom answer」に変更した.

自由記述欄は, モデルに `isOther` のような特別な選択肢を出力させる方式にはせず, クライアント側で最後に結合するようにした. モデル出力の揺れに引きずられないようにするためだ.

選択肢の数は設定ファイルで変更できるようにした.

```toml
[tools.experimental_request_user_input]
default_options_count = 4
max_questions = 3
```

`default_options_count` は通常の選択肢数, `max_questions` は1回の確認UIに出せる質問数の上限である. 候補を多く並べたい場合は数値を増やして設定できる.

```toml
[tools.experimental_request_user_input]
default_options_count = 20
max_questions = 3
```

なお, 選択肢数や質問数上限に `0` を指定した場合はエラーとする. UIとして成立しないため, schemaと実行時バリデーションの双方で弾くように実装した.

## 通常版を置き換えなかった理由

ビルドしたバイナリで公式の `codex` を上書きする案も考えたが, 通常版とは分けて共存させることにした.

fork版は実験用なので, 普段使っている設定や履歴, 認証情報を公式版と分けたい. `~/.codex/config.toml` を破損させてCodex全体の作業に影響が出る事態を避けるためだ.

fork版のコマンド名は `codex-custom` にした. forkしたリポジトリのパスを `$CODEX_FORK_DIR` としてシンボリックリンクを作成する.

```bash
ln -sf "$CODEX_FORK_DIR/codex-rs/target/debug/codex" "$HOME/.local/bin/codex-custom"
```

設定ディレクトリは環境変数で分離した.

```bash
CODEX_HOME="$HOME/.codex-custom" codex-custom
```

通常版は `~/.codex` を参照し, fork版は `~/.codex-custom` を参照する. これならfork版の動作がおかしくなってもすぐに通常版へ戻せる.

## -fで切り替えるshell function

普段はzshのショートカットである `cdxyolo` でCodexを起動していた.

元の `cdxyolo` はaliasだったが, `-f` オプションを渡したときだけfork版に切り替える分岐を書くため, shell functionに変更した.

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

これで普段の作業は `cdxyolo`, fork版を試すときだけ `cdxyolo -f` で起動できる. 完全に別コマンドへ分ける案もあったが, 使い分けの粒度は「この作業だけfork版で試す」程度なので, 入口は `cdxyolo` のままにした.

## symlinkが古い作業ディレクトリを見ていた

作業中, `codex-custom` のシンボリックリンクが古いcheckoutを参照していることに気づいた.

```text
~/.local/bin/codex-custom
-> <old-checkout>/codex-rs/target/debug/codex
```

この状態では, GitHub側のforkリポジトリを更新しても手元で起動しているバイナリは古いままになってしまう.

forkしたリポジトリを正とし, シンボリックリンクをビルド成果物に向けて張り直した.

```bash
ln -sf "$CODEX_FORK_DIR/codex-rs/target/debug/codex" "$HOME/.local/bin/codex-custom"
```

## GitHub Actionsでupstreamに追従する

fork版を運用すると, 公式Codexの更新を取り込む作業が定期的に発生する. 手作業で `openai/codex` をfetchしてmergeしビルドする方法もあるが, 手でやると忘れる. そのためGitHub ActionsでPRを作成するワークフローを追加した.

ワークフローの処理は以下の通りである.

- `openai/codex` の `main` をfetchする
- fork側の `main` にmergeする
- `request_user_input` 周りのテストを実行する
- `cargo build --bin codex` を実行する
- 通れば `bot/upstream-sync` からPRを作成する

今回のGitHub-hosted Actionsワークフローでは手元PCのバイナリ更新までは行えないため, PR作成とテストを自動化し, 手元PCへの反映作業だけを残した.

```bash
git pull
cd codex-rs
cargo build --bin codex
ln -sf "$CODEX_FORK_DIR/codex-rs/target/debug/codex" "$HOME/.local/bin/codex-custom"
codex-custom --version
```

PRをマージした後に手元でpullし, ビルドとシンボリックリンクの更新を行う.

## 作ってみて

通常版とは別に設定ディレクトリを用意し, `cdxyolo -f` を入口にしたことで, 普段使っているCodexの環境を壊さずに検証できるようになった. 公式更新への追従はGitHub ActionsでPR作成とテストまで済ませておき, 手元ではマージ後のビルドとsymlinkの更新だけを行えば済む形にしている.
