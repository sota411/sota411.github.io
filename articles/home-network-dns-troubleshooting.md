---
title: 家の回線が急に重くなったので切り分けた
date: 2026-04-11
description: 有線でも無線でも重かった家庭内回線を, Arch Linux で切り分けて DNS が主因だと特定し, Windows 側の対処までつなげた記録です.
---

## 症状

自宅の回線が急に重くなった.

有線でも無線でもWebサイトの読み込みが遅く, ページは開けるものの待機時間が発生する.

原因を切り分けるため, Arch LinuxのノートPCから順に調べた.

## 接続状況の確認

まずWi-Fiのリンク状態を確認した.

```text
$ iw dev wlan0 link
SSID: <redacted>
freq: 2462.0
signal: -25 dBm
rx bitrate: 144.4 MBit/s MCS 15 short GI
tx bitrate: 144.4 MBit/s MCS 15 short GI
```

電波強度は `-25 dBm`, 送受信のビットレートはともに `144.4 MBit/s` である.

次にルーターまでのRTTを確認した.

```text
$ ping -c 20 192.168.0.1
rtt min/avg/max/mdev = 7.074/9.368/14.874/1.658 ms
```

レイテンシは平均 9.368 ms, 最大 14.874 ms である.

## curlによる計測

`curl` のフォーマットオプションを使い, Webアクセスの処理時間を測定した.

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

名前解決を示す `time_namelookup` に8秒以上かかっている. 累積時間である `time_connect` や `time_starttransfer` との差分を見ると, 名前解決の後の接続確立やレスポンス開始自体は即座に行われている.

Cloudflareのエンドポイントからファイルをダウンロードして転送速度を確認した.

```text
$ curl -4 -L -o /dev/null -s -w 'time_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_starttransfer=%{time_starttransfer}\nspeed_download=%{speed_download}\n' 'https://speed.cloudflare.com/__down?bytes=25000000'
time_namelookup=0.037463
time_connect=0.062800
time_starttransfer=0.149302
speed_download=11906888
```

`speed_download=11906888` byte/s なので, 約95Mbps出ている.

## DNSの切り分け

名前解決をスキップするため, `--resolve` でIPアドレスを直接指定してリクエストを送った.

```text
$ curl -4 --http1.1 --resolve www.google.com:443:142.251.152.119 -o /dev/null -s -w 'remote_ip=%{remote_ip}\ntime_namelookup=%{time_namelookup}\ntime_connect=%{time_connect}\ntime_appconnect=%{time_appconnect}\ntime_starttransfer=%{time_starttransfer}\n' https://www.google.com
remote_ip=142.251.152.119
time_namelookup=0.000009
time_connect=0.037608
time_appconnect=0.068008
time_starttransfer=0.168881
```

名前解決を通さない場合はすぐに接続できた.

続いてNode.jsの `dns.Resolver` を使い, 各DNSサーバーへ直接問い合わせを実行した.

```text
ISP DNS #1 -> www.google.com: TIMEOUT (3000ms)
ISP DNS #2 -> www.google.com: TIMEOUT (3000ms)
1.1.1.1 -> www.google.com: 27.1ms
8.8.8.8 -> www.google.com: 30.2ms
```

ISP提供のDNSサーバーへの問い合わせでタイムアウトが発生していた.

## single-request-reopenの検証

DNSを公開DNSに切り替えた後も, Linux側で5秒前後待たされるリクエストが残った.

ここで `single-request-reopen` オプションを試した.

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

`single-request-reopen` を付けた実行では名前解決が約0.03秒で完了した. resolverのA/AAAA同時問い合わせ周りとの相性によって追加の待ちが発生していた.

## 設定と改善後の計測

### Linux環境

公開DNSを設定し, `/etc/resolv.conf` に `single-request single-request-reopen` を追加した.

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

名前解決の待ち時間が短縮された.

### Windows環境

家庭内のWindows PC（有線接続）でも確認した. DNSサーバーを `1.1.1.1` と `8.8.8.8` に設定した.

```text
PS> Get-DnsClientServerAddress -InterfaceAlias "イーサネット 3"
InterfaceAlias  Interface Address ServerAddresses
--------------  --------- ------- ---------------
イーサネット 3          7 IPv4    {1.1.1.1, 8.8.8.8}

PS> curl.exe -4 -o NUL -s -w "lookup=%{time_namelookup} connect=%{time_connect} start=%{time_starttransfer}`n" https://github.com
lookup=0.029849 connect=0.050341 start=0.122651
```

ルーターへのpingも確認した.

```text
PS> ping 192.168.0.1 -n 20
最小 = 0ms、最大 = 1ms、平均 = 0ms
```

Windows側もDNSサーバーの変更で解決した.

## まとめ

今回切り分けに利用したコマンドは以下の3つである.

```text
ping 192.168.0.1
curl -4 -o /dev/null -s -w 'lookup=%{time_namelookup} connect=%{time_connect} start=%{time_starttransfer}\n' https://github.com
curl -4 --resolve www.google.com:443:<IP> -o /dev/null -s -w 'lookup=%{time_namelookup} connect=%{time_connect} start=%{time_starttransfer}\n' https://www.google.com
```

ルーターまでの遅延, `curl` の処理時間分解, 名前解決をスキップした計測を順に確認することで, 遅延の箇所を特定できた.
