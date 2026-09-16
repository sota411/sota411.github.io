---
title: zshのaliasで起動コマンドをショートカット化した
date: 2026-05-22
description: Codex, agy, Claudeをyoloモードで起動する機会が多いため, zshのaliasとして登録してショートカット化した記録.
---

## はじめに

Codex, agy, ClaudeといったCLIエージェントを使う作業が増えてきた. 自分の管理下にあるリポジトリで手早く修正と確認を回したいときは, 毎回承認を挟まず一気に進めたい場面が多い.

ただ, そのたびに長い起動オプションを手入力するのは面倒だった. そこで, 普段使っているzshのaliasに登録してショートカット化した.

## aliasの登録

aliasは, シェルで長いコマンドに短い別名を付ける仕組みである. 例えば `ll` を打つだけで `ls -la` を実行できるように設定できる.

```zsh
alias ll='ls -la'
```

これと同じように, 長い起動オプションを含めたコマンドに `cdxyolo`, `agyyolo`, `cldyolo` という名前を付けた. `~/.zshrc` に追加したaliasは次の3つである.

```zsh
alias cdxyolo='codex --search --sandbox=danger-full-access --ask-for-approval=never -c sandbox_workspace_write.network_access=true'
alias agyyolo='agy --dangerously-skip-permissions'
alias cldyolo='claude --dangerously-skip-permissions'
```

`cdxyolo` はCodexをWeb検索あり, フルアクセスのサンドボックス, 承認なしで起動する. `agyyolo` と `cldyolo` は, それぞれAntigravity CLIとClaude Codeを権限確認なしで起動するためのショートカットである.

## オプションの確認

権限を緩める指定になるため, `codex --help` を確認して各オプションの役割を整理した.

- `--search`: CodexにWeb検索を使わせる指定. 実装中に最新の仕様や外部ドキュメントを調べさせたいときに使う.
- `--sandbox=danger-full-access`: サンドボックス境界を外し, ファイルシステムやネットワークの制限を緩めて動かす指定.
- `--ask-for-approval=never`: コマンド実行前の確認を省く指定. 失敗した場合も承認を求めて再実行せず, 失敗結果をそのままCodexへ返す.
- `-c sandbox_workspace_write.network_access=true`: `~/.codex/config.toml` の設定を今回だけ上書きする指定. この値自体は `workspace-write` 向けのネットワーク許可に関係する設定であり, 今回の `danger-full-access` でネットワークを許可する主因ではない.

## 登録と動作確認

普段の作業ターミナルで使えれば十分なので, 対象を広げず `~/.zshrc` だけに追記した.

登録にあたっては, まず名前の衝突を確認した. `command -v cdxyolo`, `command -v agyyolo`, `command -v cldyolo` を実行し, 既存のコマンドが存在しないことを見てから登録した.

また, 呼び出し元となる実行ファイルがPATH上にあるかも確認した. `agy` と `claude` の実体を探すと, どちらも `/home/sota411/.local/bin` 配下に存在していた.

登録後は `zsh -n ~/.zshrc` で構文エラーがないことを確かめ, `zsh -ic 'alias cdxyolo'` を実行して新しいセッションでも読み込めることを確認した.

## 気をつけること

このaliasは作業を素早く進めるには便利だが, 通常利用のデフォルトにはしない. `danger-full-access` や `dangerously-skip-permissions` はコマンド実行や読み書きの制限を大きく緩めるため, 中身を把握していないディレクトリで動かすのは避けるべきである.

自分の中では, 次の条件を満たす作業だけに絞って使っている.

- 作業ディレクトリが自分の管理下にある
- 変更内容を `git diff` で確認できる
- 外部から取得した不明なスクリプトを実行しない
