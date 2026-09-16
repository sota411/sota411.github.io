---
title: 家の回線が急に重くなったので切り分けた
date: 2026-04-11
description: 有線でも無線でも重かった家庭内回線を, Arch Linux で切り分けて DNS が主因だと特定し, Windows 側の対処までつなげた記録です.
---

## 症状

家の回線が急に重くなった.

ページは開けるものの待機時間が発生し, 有線でも無線でもWebサイトの読み込みが遅い. 最初はWi-Fiの調子を疑ったが, Arch LinuxのノートPCから順に切り分けていくことにした.

## 最初に見たこと

まずはWi-Fiのリンク状態を確認した.

```text
$ iw dev wlan0 link
SSID: <redacted>
freq: 2462.0
signal: -25 dBm
rx bitrate: 144.4 MBit/s MCS 15 short GI
tx bitrate: 144.4 MBit/s MCS 15 short GI
```

電波強度は `-25 dBm`, 送受信のビットレートも `144.4 MBit/s` 出ている. 2.4GHz接続なので気になったが, リンク自体は良好だった.

次にルーターまでのRTTを確認した.

```text
$ ping -c 20 192.168.0.1
rtt min/avg/max/mdev = 7.074/9.368/14.874/1.658 ms
```

レイテンシは min/avg/max で 7.074 / 9.368 / 14.874 ms だった. これだけでWebアクセス全体が遅くなる理由には見えない.

## 95Mbps出るのに名前解決で8秒待つ

Webアクセスで何に時間がかかっているのかを調べるため, `curl` のフォーマットオプションを使って処理時間を計測した.

```text
$ curl -4 --http1.1 -o /dev/null -s -w 'host=github.com\ntime_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_starttransfer=%{time_starttransfer}\n' https://github.com
host=github.com
time_namelookup=8.043343
time_connect=8.072723
time_starttransfer=8.137182

$ curl -4 --http1.1 -o /dev/null -s -w 'host=youtube.com\ntime_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_starttransfer=%{time_starttransfer}\n' https://youtube.com
host=youtube.com
time_namelookup=8.052221
time_connect=8.069912
time_starttransfer=8.184691
```

名前解決を示す `time_namelookup` に8秒以上かかっている. `time_connect` や `time_starttransfer` は開始からの累積時間であるため差分を見ると, 名前解決の後のTCP接続は約0.02–0.03秒, 応答開始までは約0.09–0.13秒で進んでいた.

念のためCloudflareのエンドポイントからファイルをダウンロードして転送速度も確認した.

```text
$ curl -4 -L -o /dev/null -s -w 'time_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_starttransfer=%{time_starttransfer}\nspeed_download=%{speed_download}\n' 'https://speed.cloudflare.com/__down?bytes=25000000'
time_namelookup=0.037463
time_connect=0.062800
time_starttransfer=0.149302
speed_download=11906888
```

`speed_download=11906888` byte/s なので約95Mbps出ている一方で, 名前解決に8秒かかっていた.

## DNSを迂回して確認する

名前解決をスキップするため, `--resolve` オプションでIPアドレスを直接指定してリクエストを送った.

```text
$ curl -4 --http1.1 --resolve www.google.com:443:142.251.152.119 -o /dev/null -s -w 'remote_ip=%{remote_ip}\ntime_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_appconnect=%{time_appconnect}\ntime_starttransfer=%{time_starttransfer}\n' https://www.google.com
remote_ip=142.251.152.119
time_namelookup=0.000009
time_connect=0.037608
time_appconnect=0.068008
time_starttransfer=0.168881
```

DNSを通さないと待ち時間が消えた.

続いてNode.jsの `dns.Resolver` を使い, 各DNSサーバーへ直接問い合わせを実行した.

```text
ISP DNS #1 -> www.google.com: TIMEOUT (3000ms)
ISP DNS #2 -> www.google.com: TIMEOUT (3000ms)
1.1.1.1 -> www.google.com: 27.1ms
8.8.8.8 -> www.google.com: 30.2ms
```

公開DNSの `1.1.1.1` (27.1ms) や `8.8.8.8` (30.2ms) は応答が返るのに対し, ISP提供のDNSサーバー宛てへの問い合わせで3000msのタイムアウトが発生していた.

## 公開DNSでも残った5秒の待ち

ISP提供DNSのタイムアウトが分かったため公開DNSへ切り替えたが, Linux側でまだ5秒前後待たされるリクエストが残った.

resolverの挙動を疑い, `single-request-reopen` オプションを試した.

```text
$ curl -4 --http1.1 -o /dev/null -s -w 'host=github.com\ntime_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_starttransfer=%{time_starttransfer}\n' https://github.com
host=github.com
time_namelookup=5.037126
time_connect=5.062832
time_starttransfer=5.127349

$ RES_OPTIONS='single-request-reopen' curl -4 --http1.1 -o /dev/null -s -w 'host=github.com\ntime_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_starttransfer=%{time_starttransfer}\n' https://github.com
host=github.com
time_namelookup=0.033803
time_connect=0.062845
time_starttransfer=0.138969
```

`single-request-reopen` を付けた実行では名前解決が約0.03秒で完了した. 今回の問題は, ISP提供DNSの一部問い合わせがタイムアウトしていたことと, resolverのA/AAAA同時問い合わせ周りの挙動によって追加の待ちが乗っていたことの2段階だった. 待ちの詳しい発生箇所までは特定していないが, resolverの設定で回避できた.

## 実際の設定

### Linux環境

Linux側では公開DNSを設定し, `/etc/resolv.conf` に `single-request single-request-reopen` を追加した.

```text
$ curl -4 --http1.1 -o /dev/null -s -w 'host=github.com\ntime_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_starttransfer=%{time_starttransfer}\n' https://github.com
host=github.com
time_namelookup=0.034294
time_connect=0.066941
time_starttransfer=0.142951

$ curl -4 --http1.1 -o /dev/null -s -w 'host=youtube.com\ntime_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_starttransfer=%{time_starttransfer}\n' https://youtube.com
host=youtube.com
time_namelookup=0.033483
time_connect=0.066065
time_starttransfer=0.194561
```

GitHubもYouTubeも名前解決が約0.03秒になり, 待機時間が解消した.

### Windows環境

家庭内のWindows PC(有線接続)でも確認した.

```text
PS> Get-DnsClientServerAddress -InterfaceAlias "イーサネット 3"
InterfaceAlias  Interface Address ServerAddresses
--------------  --------- ------- ---------------
イーサネット 3          7 IPv4    {1.1.1.1, 8.8.8.8}

PS> curl.exe -4 -o NUL -s -w "lookup=%{time_namelookup} connect=%{time_connect} start=%{time_starttransfer}`n" https://github.com
lookup=0.029849 connect=0.050341 start=0.122651
```

DNSサーバーを `1.1.1.1` と `8.8.8.8` に設定したところ, Windows側はresolverの追加設定なしで名前解決が0.03秒前後に短縮された.

```text
PS> ping 192.168.0.1 -n 20
最小 = 0ms、最大 = 1ms、平均 = 0ms
```

ルーターへのpingも平均0msで推移している.

## 次回使うコマンド

また同じように回線が重くなったときは, 次の3つのコマンドから順に切り分けていく.

```text
ping 192.168.0.1
curl -4 -o /dev/null -s -w 'lookup=%{time_namelookup} connect=%{time_connect} start=%{time_starttransfer}\n' https://github.com
curl -4 --resolve www.google.com:443:<IP> -o /dev/null -s -w 'lookup=%{time_namelookup} connect=%{time_connect} start=%{time_starttransfer}\n' https://www.google.com
```
