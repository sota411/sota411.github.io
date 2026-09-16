---
title: pacmanの自動更新をcronからanacronへ移した
date: 2026-06-01
description: Arch Linuxのpacman自動更新をroot cronからanacron配下のcron.dailyへ移し, 03:00固定実行による取りこぼしを避けるようにした記録.
---

## やりたかったこと

Arch Linuxのパッケージ更新を自動で回すため, rootのcrontabに次の設定を入れていた.

```cron
0 3 * * * /usr/bin/pacman -Syu --noconfirm
```

毎日03:00に`pacman -Syu --noconfirm`を実行する設定である. ジョブ自体の動作は`cronie`のログと`/var/log/pacman.log`で確認できていた.

```text
Jun 01 03:00:00 lenovo-pc CROND[1094562]: (root) CMD (/usr/bin/pacman -Syu --noconfirm)
Jun 01 03:01:08 lenovo-pc CROND[1094559]: (root) CMDEND (/usr/bin/pacman -Syu --noconfirm)
```

```text
[2026-06-01T03:00:00+0900] [PACMAN] Running '/usr/bin/pacman -Syu --noconfirm'
[2026-06-01T03:00:24+0900] [ALPM] transaction completed
```

cronの実行自体は成功していたものの, 自分のPCを起動している時間に日次更新したいという目的には合っていなかった. 03:00にPCの電源が落ちているとその日の実行が飛んでしまうため, 起動している時間帯に更新を拾える仕組みへ移すことにした.

## anacronを使う理由

`anacron`は日単位の周期でコマンドを実行する仕組みで, Arch manual pagesにも`does not assume that the machine is running continuously`と説明されている.

手元の`/etc/anacrontab`を確認したところ, 次の設定になっていた.

```text
SHELL=/bin/sh
PATH=/sbin:/bin:/usr/sbin:/usr/bin
MAILTO=root
RANDOM_DELAY=45
START_HOURS_RANGE=3-22

1	5	cron.daily		nice run-parts /etc/cron.daily
7	25	cron.weekly		nice run-parts /etc/cron.weekly
@monthly 45	cron.monthly		nice run-parts /etc/cron.monthly
```

`cron.daily`は1日周期で, 基本の5分遅延に`RANDOM_DELAY=45`による追加遅延が乗る. 実行時間帯は`START_HOURS_RANGE=3-22`なので, 03:00から22:00の間にPCが起動していれば日次ジョブが走る. この時間帯を丸ごと逃した日は, `anacrontab(5)`の説明通りその日のジョブは実行されない.

この設定であれば, 03:00固定のcronと違って日中の稼働時間に日次更新を任せられる. 既存の`/etc/anacrontab`が呼び出す`/etc/cron.daily`にスクリプトを置く方針にした.

## 移行作業

まず`/etc/cron.daily/pacman-system-upgrade`を作った.

```sh
#!/bin/sh
set -eu

exec /usr/bin/pacman -Syu --noconfirm
```

`set -eu`を入れて, 未定義変数や途中のエラーで停止するようにした. 末尾は`exec`で`pacman`プロセスに置き換えているため, `pacman`の終了ステータスがそのままジョブの結果になる.

二重実行を避けるため, root crontabから同じ更新処理を消した.

```text
no crontab for root
```

## 設定の確認

`run-parts --test /etc/cron.daily`を実行し, 追加したスクリプトが日次ジョブとして拾われることを確認した.

```text
/etc/cron.daily/pacman-system-upgrade
```

スクリプトの実行権限も確認している.

```text
-rwxr-xr-x 1 root root 57 Jun  1 03:48 /etc/cron.daily/pacman-system-upgrade
```

`/etc/anacrontab`の構文検査は`anacron -T`で通した. 設定ファイルが有効なら終了コード0を返すため, 構文上の問題はなかった. スクリプト自体の構文も`sh -n /etc/cron.daily/pacman-system-upgrade`でチェックした.

なお, ここで確認したのは設定や権限の正しさであり, 移行後にanacron経由で定期実行が走ったログはまだ観測していない. 実際の更新ログは今後の稼働時に確認する.

## 注意点

`pacman --noconfirm`は対話確認を飛ばすオプションであるため, 手元でログを確認する前提の設定である. pacmanのマニュアルでも, `--noconfirm`はスクリプトから実行したい場合以外は良い考えではないと説明されている.

そのため, この設定は自分のPCでpacmanログを後から確認する用途に限定している. 管理対象が複数台ある場合や失敗通知まで含めたい場合は, `systemd timer`と専用のserviceに分けた方が追跡しやすい.

## 参考

- [anacron(8) - Arch manual pages](https://man.archlinux.org/man/anacron.8.en)
- [anacrontab(5) - Arch manual pages](https://man.archlinux.org/man/anacrontab.5.en)
- [run-parts(8) - Arch manual pages](https://man.archlinux.org/man/run-parts.8.en)
- [pacman(8) - Arch manual pages](https://man.archlinux.org/man/pacman.8.en)
