---
title: zshのaliasで起動コマンドをショートカット化した
date: 2026-05-22
description: Codex, agy, Claudeをyoloモードで起動する機会が多いため, zshのaliasとして登録してショートカット化した記録です.
---

## はじめに

Codex, agy, Claudeを日常的に使う際, yoloモードで起動することが多いので, zshのaliasにしてショートカット化しました.

## aliasとは

aliasは, シェルで長いコマンドに短い別名を付ける仕組みです. zshでは次のように登録できます.

```zsh
alias ll='ls -la'
```

これと同じで, 長い起動オプションを含めたコマンドに `cdxyolo`, `agyyolo`, `cldyolo` という短い名前を付けました.

## 追加したalias

`~/.zshrc` に追加したaliasは次の3つです.

```zsh
alias cdxyolo='codex --search --sandbox=danger-full-access --ask-for-approval=never -c sandbox_workspace_write.network_access=true'
alias agyyolo='agy --dangerously-skip-permissions'
alias cldyolo='claude --dangerously-skip-permissions'
```

`cdxyolo` はCodexをWeb検索あり, フルアクセスのサンドボックス, 承認なしで起動します.
`agyyolo` と `cldyolo` は, それぞれAntigravity CLIとClaude Codeを権限確認なしで起動するためのショートカットです.

## オプションの内容

自分の管理下にあるリポジトリで短時間に修正と確認を行いたい場面では, 毎回承認を挟まず一気に進めたいことが多々あります. 権限を緩める指定になるため, `codex --help` を確認して各オプションを整理しました.

- `--search`: CodexにWeb検索を使わせる指定. 実装中に最新の仕様や外部情報を確認したいときに使います.
- `--sandbox=danger-full-access`: Codexが実行するシェルコマンドに対してサンドボックス境界を外し, ファイルシステムやネットワークの制限を緩めて動かします.
- `--ask-for-approval=never`: コマンド実行前の確認を省く指定. 失敗した場合も承認を求めて再実行せず, 失敗結果をそのままCodexへ返します.
- `-c sandbox_workspace_write.network_access=true`: `~/.codex/config.toml` に書く設定を今回の起動時だけ上書きする指定. この値自体は `workspace-write` 向けのネットワーク許可に関係します.

CodexにWeb検索を渡し, サンドボックス制限と承認待ちを省いて起動するための設定です.

## 登録と確認

既定シェルがzshなので, `~/.zshrc` に追加しました.

まず既存コマンドと衝突していないことを `command -v cdxyolo`, `command -v agyyolo`, `command -v cldyolo` で確認しました.

元になる実行ファイルの `agy` と `claude` がPATH上にあることも確認しています. どちらも `/home/sota411/.local/bin` 配下にありました.

登録後は `zsh -n ~/.zshrc` で構文エラーがないことを確かめ, `zsh -ic 'alias cdxyolo'` で読み込めることを確認しました.

## 気をつけること

`danger-full-access` や `dangerously-skip-permissions` はコマンド実行や読み書きの制限を大きく緩める指定なので, 通常利用の既定値にはしません.

自分の中では, 次の条件を満たすときだけ使っています.

- 作業ディレクトリが自分の管理下にある
- 変更内容を `git diff` で確認できる
- 外部から取得した不明なスクリプトを実行しない
