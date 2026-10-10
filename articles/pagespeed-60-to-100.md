---
title: ポートフォリオのPageSpeed Insightsを60点台から100点へ改善した記録
date: 2026-10-10
description: ポートフォリオの初回測定61点から全カテゴリ100点に至るまでの調査, 試行錯誤, 悪化要因の分析と対処の記録.
---

ポートフォリオサイト [https://sota411.me/](https://sota411.me/) のトップページを対象に, 読み込み速度と各種品質指標の改善作業を実施した. 2026年10月10日にCodexを使い, 原因の切り分け, コードの修正, 公開環境でのPageSpeed Insights測定を順に進めた.

初回のモバイル測定はPerformanceが60点台にとどまっていた. 修正を重ねて最終的にモバイルとPCの双方で全4カテゴリ100点を記録したが, 途中でスコアが37点や59点へ急落する局面もあった. 本記事では, 単純な成功手順だけでなく, 指標が悪化した要因や取り消した変更を含めて判断の過程を記録する.

## 初回測定の結果と課題の整理

作業開始時の状態を把握するため, 公開環境で最初の測定を実施した. 測定日時は2026-10-10 16:45:25 JSTであり, 詳細なレポートは[初回公開測定結果](https://pagespeed.web.dev/analysis/https-sota411-me/1gvwa0dn2n?form_factor=mobile)に残っている.

モバイル環境ではPerformanceが61, Accessibilityが95, Best Practicesが100, SEOが85だった. 描画指標はFCPが6.493秒, LCPが6.643秒, Speed Indexが6.493秒を記録した一方で, TBTとCLSはともに0だった. 同日時のPC環境は各カテゴリが89, 91, 100, 85で, FCPは1.367秒, LCPは1.407秒, TBTとCLSは0だった.

最初の内容が描画されるFCPと, 画面内の大きな要素が描画されるLCPに6秒以上かかっていた. まず初期描画までの待ちを調べることにした. [TBTはFCP後の長いタスクによるブロック時間を集計する指標](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time)なので, 0でも初期描画前のJavaScript処理は調査対象に残る. Skills & toolsセクションの画像表示が遅いという指摘にも対応した.

## 画像配信の変更とレイアウトずれによる悪化

最初に着手したのは, 不要な画像の先行取得の停止と画像形式の変換である（[PR #12](https://github.com/sota411/sota411.github.io/pull/12)）.

Notesセクションの画像要素にはHTML上で `loading="lazy"` が付与されていたが, JavaScript側で `image.loading = 'eager';` と動的に上書きする記述が存在していた. この上書きにより, スクロールしなければ見えない画像が初期の通信帯域を圧迫していた. 該当の上書き行を削除し, 初回読み込みでsig19画像のリクエストが発生しないこと, そしてNotes到達後に画像レイヤーがデコードされる挙動をブラウザーで確かめた.

あわせて, 制作実績3作品に含まれる計11サイズのWebP画像をAVIFへ変換した. 対象ファイル11個の合計サイズは3,582,418バイトから670,866バイトへ減り, 約81.3%の削減となった. picture要素を使って従来のWebPもフォールバックとして残している. LinkZipのPNG画像2枚は, 画素の一致を確認した上でWebPへ置き換えた.

この段階でSEOとアクセシビリティの修正も同時に反映した. canonical URLの指定を相対パスの `index.html` から絶対URLの `https://sota411.me/` に改め, robots.txtに存在した無効な相対サイトマップ宣言を削除した. これにより両端末のSEOは85から100へ向上した. またSkills見出しの階層をh2からh4へ飛んでいた構造をh2からh3へ直し, フッター背景色を明示し, ワードマークの色を#f0f0f0から#858585へ変更した. これによりモバイルのアクセシビリティは95から100に達した.

しかし, PR #12を公開した直後の17:00:38の測定では, モバイルPerformanceが37, PCが69へと大幅に悪化した. 初回測定では0だったCLSが, モバイルで1.001, PCで0.704まで跳ね上がったことが原因だった. 調査したところ, 読み込み初期にWorkspace要素の表示位置がy座標844から0へ動くJavaScriptの配置処理と, 初期HTMLの描画位置に食い違いが生じていた. 画像サイズを減らしても, 初期表示の座標がずれる構成のままでは全体の評価を落とす結果となった.

## 初期配置の同期とLCP画像の埋め込み

レイアウトの急激なずれを抑えるため, 初期表示の座標を揃える修正を入れた（[PR #13](https://github.com/sota411/sota411.github.io/pull/13)）.

HTML内のインライン処理とCSSにおいて, アニメーション用属性, 初期transform, 要素サイズをあらかじめJavaScriptの計算結果と一致させた. あわせて共通CSSをHTMLへ直接埋め込み, 初期の外部CSS取得待ちを排除した. JavaScriptの配信を意図的に遅らせた検証を行い, PC（幅1440px）およびモバイル（幅390px）の両方で位置の差が1px以内に収まることを確認した. 17:11:13の公開測定ではモバイルPerformanceが75, PCが94へ回復し, モバイルCLSは0.001へと収束した.

続いてLCPの改善を試みた. まずLCP候補だったDiscordTranslateロゴのSVGに対してpreloadを指定した（[PR #14](https://github.com/sota411/sota411.github.io/pull/14)）. モバイルLCPは7.515秒から7.138秒へわずかに短縮したものの, Performanceスコアは75のまま変わらなかった. 別リクエストとして外部ファイルを取得する通信待ちが解消されなかったためである.

そこで, 約4KBの当該SVGファイルのみをHTML内のdata URLとして直接埋め込む形へ切り替えた（[PR #15](https://github.com/sota411/sota411.github.io/pull/15)）. 埋め込み用データは, リポジトリに保持している元SVGからビルドスクリプトのpublish.pyを用いて生成した. 17:18:33の測定においてモバイルPerformanceは98, PCは97へ向上し, モバイルLCPは1.883秒まで改善した.

## アイコンリクエストの集約と操作性の確認

以前から指摘されていたSkills & toolsセクションの表示遅延に対処した（[PR #16](https://github.com/sota411/sota411.github.io/pull/16)）.

サイト全体で70箇所あるロゴ表示は, 合計47個の個別画像ファイルを参照していた. 特にSkillsセクションだけで40回のリクエストが発生していたため, これらを単一の `tech-icons.svg` に集約した. 実装にはSVGの `<view>` 要素とURLフラグメントを利用し, 表示領域を切り替えている.

`assets/weave/tech-icons.svg?v=内容のハッシュ#python`

この方式を採用することで, 既存のimg要素とalt属性を保ったまま通信回数を絞り込んだ. 統合後のSVGは未圧縮で237,226バイト, gzip圧縮後で約129,819バイトとなった. 個別ファイル群の合計容量を極小化するよりも, 40回におよぶHTTPリクエストの往復を1回にまとめることを選んだ.

同時に, 容量の大きかったLinux, GoReleaser, Cobraの3ロゴを最適化し, 合計サイズを600,382バイトから69,922バイトへ減らした. LinuxとGoReleaserの2つは画素一致を確認した可逆圧縮であり, Cobraは品質95を指定した非可逆圧縮である. 修正後は70箇所すべてのロゴについて表示とデコードをブラウザーで確認した.

あわせてFinderの補助文字とスクロール案内を濃くしてコントラストを改善し, 縮小表示中の要素に対して `finder.inert = scale < .99;` を適用した. これにより縮小中の細かなリンクをキーボード操作の対象から除外し, 拡大表示時のみ操作できるようにした. モバイル表示, reduced motion有効時, JavaScript無効環境でも通常の操作が維持されることを確認し, PCのアクセシビリティも100に達した.

## NGINXの設定変更とCSS非同期分割の失敗

画像の集約と並行して, Raspberry Pi上のNGINX配信設定を変更した. HTTP/2通信の有効化, テキストおよびSVGの圧縮, そして公開ファイルを600秒保持するproxy cacheを設定し, 再検証と同時取得の抑制も組み込んだ. 配信設定を変更した直後の17:47:12の測定ではモバイル98, PC98を記録した.

ここで, HTML転送量をさらに減らす目的で共通CSSの分割と非同期読み込みを試みた（[PR #17](https://github.com/sota411/sota411.github.io/pull/17)）. 約31KBの共通CSSから初期表示に必要な約8KBのみをHTML内に残し, 残りのスタイルシートを外部から非同期で取得する構成を組んだ. gzip後のHTMLサイズは21,452バイトから15,740バイトへと約27%減少した.

しかし, 17:58:05の測定でモバイルPerformanceは98から59へと急落した. FCPは6.379秒, LCPは10.804秒を記録した. 追加したCSSのネットワーク取得と適用待ちが発生し, JavaScriptの実行もその完了を待つ構成になっていたためである. 測定値には回ごとのネットワークの揺れが含まれるため, この構成変更だけで40点近い悪化の全要因を説明できるとは断定できない. CSSの取得・適用待ちが増える構成と公開測定の悪化を確認したため, 分割を取り消して共通CSS全体をHTMLへ直接埋め込む構成へ差し戻した（[PR #18](https://github.com/sota411/sota411.github.io/pull/18)）. 18:08:55の測定でモバイルPerformanceは90, PCは98へ戻った.

続いて, font-displayの指定をoptionalへ変更し, インライン配置していたLCP用SVGのdecoding属性をasyncからsyncへ切り替えた（[PR #19](https://github.com/sota411/sota411.github.io/pull/19)）. 18:34:25の測定ではモバイル98, PC99となった. JavaScriptモジュールのHTML内への埋め込みも試行したが, 明確な性能改善が見られなかったため最終案には含めなかった.

## 配信インフラの全体像とCloudflareの導入

アセットの調整を進めた後, CDNとしてCloudflareを前段に配置した. サイト全体の配信経路は以下の通りである.

<iframe src="diagrams/pagespeed-delivery.html" title="公開ファイルと履歴書・APIの配信経路" loading="lazy" style="display:block;width:100%;height:840px;margin:24px auto;border:0;"></iframe>

[配信経路の図を単独で開く](diagrams/pagespeed-delivery.html)

図の幅は960pxで設計しているため, 画面幅が狭い端末では枠内を横スクロールして確認できる.

通常の静的ファイルはブラウザーからCloudflareを経由し, Raspberry Pi上で動作するNGINXを経てGitHub Pagesから取得される. 履歴書ファイルやAPIリクエストは別系統のバックエンドへ接続する.

Cloudflareでは対象ホストのProxyを有効化し, オリジン証明書の検証を行うStrict TLSを適用した. キャッシュ対象は公開HTML, CSS, JS, 画像, フォントを含む指定済みの50パスにおける匿名のGETおよびHEADリクエストに限定し, 認証ヘッダーやCookieを含むリクエストは除外した. また, NGINX側で訪問者の実IPアドレスを正しく復元するため, [Cloudflare公式の復元手順](https://developers.cloudflare.com/support/troubleshooting/restoring-visitor-ips/restoring-original-visitor-ips/)に基づき, 公開されている送信元IP範囲のみを信頼する設定を追加した.

代表的な画像へのアクセスでキャッシュHITと約0.1秒の応答速度を確認できたが, 18:58以降の公開測定ではモバイルPerformanceが60点台へ落ち込む回が散見された. 自動挿入されるRUM（Real User Measurement）スクリプトの影響を疑って無効化したが, 無効化直前の60点から直後が61点となり, スコアの変動を根本的に解決する要因ではなかった. キャッシュのHIT率や応答速度の改善だけで, モバイル環境の初期描画が安定するとは言えない状態だった.

## フォント配信の切り分けと描画タイミングの制御

残る遅延の原因を突き止めるため, ローカル環境において公式Lighthouse設定を用いた切り分け実験を実施した. 外部のGoogle Fontsを読み込む通常状態で測定したところ, モバイルPerformanceは59（FCP 7.017秒, LCP 8.098秒）だった. 一方でGoogle Fontsへの通信のみをブロックした状態ではスコアが99（FCPおよびLCP 1.727秒）まで伸びた. この実験から, 外部フォントの取得待ちが初期描画を遅らせている中心的な要因だと判明した.

従来のフォント読み込みは欧文と日本語のWebフォントを含んでおり, 転送量は合計約850KBに達していた. そこでフォントの配信構成を変更した（[PR #20](https://github.com/sota411/sota411.github.io/pull/20)）.

Google Fonts公式で配布されているGoogle SansのLatin可変フォント（ウェイト400–700, 35,852バイト）を加工せずダウンロードし, 自サイトのオリジンから直接配信する形式へ変更した. 日本語フォントについてはWebフォントの配信を取りやめ, システムフォントへ委ねる設計とした.

```css
@font-face {
  font-family: 'Google Sans';
  font-style: normal;
  font-weight: 400 700;
  font-display: optional;
  src: url('fonts/google-sans-latin-v71.woff2') format('woff2');
}
```

上記は説明用の抜粋であり, [実際のリポジトリのCSS](https://github.com/sota411/sota411.github.io/blob/1c8892b4a8f85a21605a85e41a70ac9a01fc64a5/assets/weave/site.css)ではLatin用のunicode-rangeも指定している. [MDNのfont-display仕様](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display)の通り, `optional` はごく短いブロック期間を持ちスワップ期間を持たないため, 取得が遅れたフォントによる後からの文字ちらつきを抑えられる.

従来はフォント通信の転送量が約850KBだった. 最終案では35.9KBのLatin WOFF2を配信する. この差には日本語Webフォントを外した効果も含まれる. これにより端末環境ごとに日本語の字形は異なる表示となる. 検討段階では現在使用している文字のみを抽出した日本語Webフォント（約158KB）の作成や, 欧文の独自縮小（約20KB）も検証したが, 将来の記事追加に伴う文字管理の運用負荷を考慮して見送った.

あわせて, メインのJavaScriptモジュールにおいて初期化の実行順序を調整した. 要素の位置計算を開始する前に, 2回の `requestAnimationFrame` を経由する処理を追加した.

```js
await new Promise(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(resolve))
);
```

[MDNのrequestAnimationFrame仕様](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)にある通り, このAPI自体は次の再描画の直前に呼び出されるコールバックであり, 描画の完了そのものを保証するものではない. ただし, スクリプト実行によるメインスレッドの占有前にブラウザーへ初回描画の機会を提供する効果がある.

## 最終測定結果と検証

フォント配信とJavaScript初期化の変更を反映させた後, 公開環境で最終測定を実施した. 測定日時は2026-10-10 19:40:33 JSTである.

![2026年10月10日19時40分のモバイル測定. 4カテゴリが100点](images/pagespeed-100-mobile.jpg)

最終的な公開測定において, モバイルとPCの両端末で全4カテゴリ100点を達成した. モバイルの詳細は[公開PSIモバイル結果](https://pagespeed.web.dev/analysis/https-sota411-me/cvp9qnax2o?form_factor=mobile), PCの詳細は[公開PSIデスクトップ結果](https://pagespeed.web.dev/analysis/https-sota411-me/cvp9qnax2o?form_factor=desktop)で確認できる.

モバイル環境の描画指標はFCPが1.281秒, LCPが1.356秒, Speed Indexが1.281秒, TBTが0ミリ秒, CLSが0だった. PC環境の描画指標はFCP, LCP, Speed Indexがいずれも0.402秒であり, TBTとCLSは0だった.

フォント配信の見直しとJavaScript初期化の調整は同一のプルリクエストで公開したため, スコア改善の寄与度を各変更へ個別に切り分けることはできない. また, ローカル検証の候補段階では100点が出たものの, 最終コミット自体のローカル実行結果は99点だった. 最終的な目標達成は, ローカルの単発結果のみで判断せず, 公開環境のPageSpeed Insightsにおいて両端末の測定値を確認して判断した.

機能検証としては, 既存の自動テスト29件の通過に加え, 画面幅1440px, 390px, 320pxの各端末サイズでの表示, キーボード操作, reduced motion設定時の挙動, JavaScript無効環境での表示を確認した.

なお, 本記事で示したモバイルの測定値は, Lighthouse 13.5.0およびHeadless Chromium 153.0.8010.36を用い, Moto G Powerエミュレーションと低速4G回線という初回読み込みのラボ条件で取得されたものである. 測定時点のPageSpeed Insightsには, 利用できるCrUX（Chrome User Experience Report）の実利用者データが表示されなかった. [Google公式のスコアリング解説](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring)にある通り, Performanceスコアは各指標の重み付け計算によって算出されるものであり, 通信環境や端末スペックによって変動する. また, アクセシビリティのスコア100は機械的な診断項目の適合を示すものであり, すべての利用者に対する完全な操作性を保証するものではない.
