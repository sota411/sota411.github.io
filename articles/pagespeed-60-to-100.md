---
title: ポートフォリオのPageSpeed Insightsを60点台から100点へ改善した記録
date: 2026-10-10
description: モバイル61点から全カテゴリ100点へ. 画像集約, 初期配置, フォント配信の改善と, スコアを悪化させた変更の記録.
---

[sota411.me](https://sota411.me/)のトップページを, モバイル61点からモバイル・PCとも全4カテゴリ100点へ改善した. Codexで調査と修正を進め, 変更ごとに公開環境のPageSpeed Insights（PSI）で測定した.

<div class="article-table" role="region" aria-label="公開PSIの初回と最終. 2026-10-10, 初回16:45 / 最終19:40 JST" tabindex="0"><table><caption>公開PSIの初回と最終. 2026-10-10, 初回16:45 / 最終19:40 JST</caption><thead><tr><th scope="col">指標</th><th scope="col">モバイル 初回 → 最終</th><th scope="col">PC 初回 → 最終</th></tr></thead><tbody><tr><th scope="row">Performance</th><td>61 → 100</td><td>89 → 100</td></tr><tr><th scope="row">Accessibility</th><td>95 → 100</td><td>91 → 100</td></tr><tr><th scope="row">Best Practices</th><td>100 → 100</td><td>100 → 100</td></tr><tr><th scope="row">SEO</th><td>85 → 100</td><td>85 → 100</td></tr><tr><th scope="row">FCP</th><td>6.493秒 → 1.281秒</td><td>1.367秒 → 0.402秒</td></tr><tr><th scope="row">LCP</th><td>6.643秒 → 1.356秒</td><td>1.407秒 → 0.402秒</td></tr><tr><th scope="row">TBT</th><td>0ms → 0ms</td><td>0ms → 0ms</td></tr><tr><th scope="row">CLS</th><td>0 → 0</td><td>0 → 0</td></tr></tbody></table></div>

最初の表示を測るFCPと, 画面内の大きな要素の表示を測るLCPが遅かった. [TBTはFCP後のブロック時間を集計する](https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time)ため, TBTが0でも初期描画前の通信やJavaScriptは調査対象になる.

狭い画面では表を横にスクロールできる. 図や実画面を選ぶと拡大して確認できる.

## 公開測定で変更の採否を決める

<figure><a href="diagrams/pagespeed-score.html"><img src="diagrams/pagespeed-score.png" width="960" height="640" alt="モバイル公開PSIの代表8測定. 61, 37, 75, 98, 59, 90, 61, 100点へ推移" loading="lazy" decoding="async"></a><figcaption>横軸は測定順. 時間間隔は等間隔ではない. 下表の番号と対応する.</figcaption></figure>

<div class="article-table" role="region" aria-label="代表8測定と変更内容. 番号はグラフに対応, 時刻はJST" tabindex="0"><table><caption>代表8測定と変更内容. 番号はグラフに対応, 時刻はJST</caption><thead><tr><th scope="col">番号 / 時刻</th><th scope="col">変更と判断</th><th scope="col">モバイル Performance</th></tr></thead><tbody><tr><th scope="row">1 / 16:45</th><td><a href="https://pagespeed.web.dev/analysis/https-sota411-me/1gvwa0dn2n?form_factor=mobile">初回測定</a>. 初期描画の待ちを調査</td><td>61</td></tr><tr><th scope="row">2 / 17:00</th><td><a href="https://github.com/sota411/sota411.github.io/pull/12">PR #12</a>. 遅延読み込みと画像形式を修正. CLSが悪化</td><td>37</td></tr><tr><th scope="row">3 / 17:11</th><td><a href="https://github.com/sota411/sota411.github.io/pull/13">PR #13</a>. HTMLとJSの初期配置を同期</td><td>75</td></tr><tr><th scope="row">4 / 17:18</th><td><a href="https://github.com/sota411/sota411.github.io/pull/15">PR #15</a>. LCP画像をHTMLへ埋め込み</td><td>98</td></tr><tr><th scope="row">5 / 17:58</th><td><a href="https://github.com/sota411/sota411.github.io/pull/17">PR #17</a>. CSSを分割. 取得・適用待ちが増加</td><td>59</td></tr><tr><th scope="row">6 / 18:08</th><td><a href="https://github.com/sota411/sota411.github.io/pull/18">PR #18</a>. CSS分割を取り消し</td><td>90</td></tr><tr><th scope="row">7 / 19:14</th><td>CDN導入後も外部フォントの取得待ちが残る</td><td>61</td></tr><tr><th scope="row">8 / 19:40</th><td><a href="https://github.com/sota411/sota411.github.io/pull/20">PR #20</a>. フォント配信とJS初期化を変更</td><td>100</td></tr></tbody></table></div>

画像を軽くした直後とCSSを分割した直後にスコアが落ちた. 容量の削減だけを見て採用せず, 表示位置と描画までの待ちを調べ直した.

## 画像を軽くし, 初期配置を揃える

[PR #12](https://github.com/sota411/sota411.github.io/pull/12)で, 初期画面に不要な通信を減らした.

- Notes画像の`loading="lazy"`を`image.loading = 'eager';`で上書きする処理を削除した.
- 制作実績画像をAVIFへ変換し, `picture`要素にWebPの代替画像を残した.
- LinkZipのPNG画像2枚は, 画素一致を確認してWebPへ変換した.

<div class="article-table" role="region" aria-label="画像ファイルの容量と通信回数の変更" tabindex="0"><table><caption>画像ファイルの容量と通信回数の変更</caption><thead><tr><th scope="col">対象</th><th scope="col">変更前</th><th scope="col">変更後</th></tr></thead><tbody><tr><th scope="row">制作実績3作品の11ファイル合計</th><td>3,582,418 B</td><td>670,866 B（81.3%減）</td></tr><tr><th scope="row">Linux / GoReleaser / Cobraの3ロゴ合計</th><td>600,382 B</td><td>69,922 B</td></tr><tr><th scope="row">Skillsのロゴ取得リクエスト</th><td>40回</td><td>1回</td></tr></tbody></table></div>

ファイル合計の削減率は, 初回ページ全体の転送量の削減率を表すものではない. 3ロゴのうちLinuxとGoReleaserは可逆圧縮, Cobraは品質95の非可逆圧縮である.

画像を軽くしても, 公開直後のCLSは1.001へ悪化した. WorkspaceがJavaScriptの初期化でy座標844から0へ移動していた. [PR #13](https://github.com/sota411/sota411.github.io/pull/13)ではHTML・CSSの初期transformとサイズをJSの計算結果へ揃えた. JSを遅らせた検証でも配置差が1px以内になり, モバイルCLSは0.001へ戻った.

LCP候補のDiscordTranslateロゴは, [preloadだけ](https://github.com/sota411/sota411.github.io/pull/14)では取得待ちが残った. [PR #15](https://github.com/sota411/sota411.github.io/pull/15)で約4KBのSVGだけをdata URLとしてHTMLへ埋め込んだ. 元SVGを正本にし, `publish.py`で埋め込みを生成している.

## Skillsのアイコンを1つのSVGへまとめる

Skillsの画像表示が遅かったため, [PR #16](https://github.com/sota411/sota411.github.io/pull/16)で個別ファイルへの通信を集約した. サイト全体の70箇所で使う47種類のロゴを`tech-icons.svg`へ収録した.

<figure><a href="diagrams/pagespeed-sprite.html"><img src="diagrams/pagespeed-sprite.png" width="960" height="744" alt="1つのSVGからPython, TypeScript, Goのviewを選んで各imgへ表示する仕組み" loading="lazy" decoding="async"></a><figcaption>47種類のうち3種類を図示. Skillsの取得は40リクエストから1へ.</figcaption></figure>

`tech-icons.svg?v=内容のハッシュ#python`のように, URL末尾でSVGの`<view>`を選ぶ. 既存の`img`と`alt`を維持できる. まとめたSVGはgzip後で約129.8KBになったが, Skillsの細かいリクエストを減らす判断を優先した.

<figure><a href="images/pagespeed-skills.jpg"><img src="images/pagespeed-skills.jpg" width="1100" height="587" alt="公開サイトのSkills and toolsの見出しとLanguagesのロゴ" loading="lazy" decoding="async"></a><figcaption>改善後の公開画面. SkillsのLanguages部分.</figcaption></figure>

70箇所すべての画像のデコードと, キーボード操作, reduced motion, JavaScript無効時の表示を確認した. SEOはcanonicalとrobots.txtを修正し, Accessibilityは見出し階層とコントラストを改善した. Finderの縮小中は`inert`で細かなリンクをフォーカス対象から外し, 拡大後に操作できるようにした.

## CSS分割を取り消し, CDNの効果を確かめる

[PR #17](https://github.com/sota411/sota411.github.io/pull/17)では, 共通CSSの初期表示部分だけをHTMLへ残し, 残りを非同期取得する構成を試した. gzip後のHTMLは21,452 Bから15,740 Bへ減ったが, 追加CSSの取得・適用と, それを待つJS処理が増えた. 公開測定も悪化したため, [PR #18](https://github.com/sota411/sota411.github.io/pull/18)で全体を埋め込む構成へ戻した. 回線の揺れもあるため, 悪化の全量をCSS分割だけに帰することはできない.

Raspberry PiのNGINXでHTTP/2, 圧縮, 公開ファイルのキャッシュを有効化し, 前段にCloudflareを置いた.

<figure><a href="diagrams/pagespeed-delivery.html"><img src="diagrams/pagespeed-delivery.png" width="960" height="1000" alt="ブラウザーからCloudflare, NGINXを経由し, 公開ファイルはGitHub Pages, 履歴書・APIはバックエンドへ届く配信経路" loading="lazy" decoding="async"></a><figcaption>配信元への経路. キャッシュHIT時には途中の取得を省ける.</figcaption></figure>

Cloudflareのキャッシュは指定した公開パスへの匿名GET・HEADに限定し, Cookieや認証ヘッダーを持つリクエストと履歴書・APIを除外した. 画像でキャッシュHITを確認しても, 初期描画が遅い測定は残った. 自動挿入されるRUMスクリプトの無効化でも解決せず, 外部フォントを切り分けることにした.

## 最後にフォントと初期化の順序を変えた

<div class="article-table" role="region" aria-label="ローカルLighthouseの切り分け. 公開PSIとは別の実験" tabindex="0"><table><caption>ローカルLighthouseの切り分け. 公開PSIとは別の実験</caption><thead><tr><th scope="col">条件</th><th scope="col">Performance</th><th scope="col">FCP / LCP</th></tr></thead><tbody><tr><th scope="row">外部Google Fontsを通常取得</th><td>59</td><td>7.017秒 / 8.098秒</td></tr><tr><th scope="row">Google Fontsへの通信をブロック</th><td>99</td><td>1.727秒 / 1.727秒</td></tr></tbody></table></div>

外部フォントの取得が描画を遅らせる主要因と判断し, [PR #20](https://github.com/sota411/sota411.github.io/pull/20)で配信方法を変えた. フォントを止めたまま公開したわけではない.

<figure><a href="diagrams/pagespeed-font.html"><img src="diagrams/pagespeed-font.png" width="960" height="880" alt="最終構成. 同一オリジンのLatin WOFF2と端末の日本語フォントを使う" loading="lazy" decoding="async"></a><figcaption>欧文は同一オリジン配信. 日本語の字形は端末によって異なる.</figcaption></figure>

旧構成では欧文・日本語Webフォントの転送量が約850KBあった. 最終案では公式のLatin WOFF2（35.9KB）を加工せず自サイトから配信し, 日本語は端末の書体を使う. 日本語Webフォントを外した分も含む変更なので, 配信元の変更だけで容量が減ったわけではない.

```css
@font-face {
  font-family: 'Google Sans';
  font-style: normal;
  font-weight: 400 700;
  font-display: optional;
  src: url('fonts/google-sans-latin-v71.woff2') format('woff2');
}
```

[実際のCSS](https://github.com/sota411/sota411.github.io/blob/1c8892b4a8f85a21605a85e41a70ac9a01fc64a5/assets/weave/site.css)ではLatinの`unicode-range`も指定する. [`optional`は短いブロック期間を持ち, スワップ期間を持たない](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display). 遅い取得で後から書体を切り替える動作を抑える. 使用文字だけの日本語サブセットも試したが, 今後の記事で文字を追加するたびに管理が必要になるため採用しなかった.

同じPRで, JSの位置計算の前に2回の`requestAnimationFrame`を挟んだ.

```js
await new Promise(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(resolve))
);
```

初期化の前にブラウザーへ描画の機会を与える処理であり, [描画完了を保証するAPIではない](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame). フォントとJSを同時に変更したため, 公開スコアへの寄与は個別に分けられない.

<figure><a href="images/pagespeed-100-mobile.jpg"><img src="images/pagespeed-100-mobile.jpg" width="618" height="708" alt="2026年10月10日19時40分の公開PSIモバイル測定. 4カテゴリすべて100点" loading="lazy" decoding="async"></a><figcaption>2026-10-10 19:40 JSTのモバイル実測画面.</figcaption></figure>

最終の[モバイル](https://pagespeed.web.dev/analysis/https-sota411-me/cvp9qnax2o?form_factor=mobile)と[PC](https://pagespeed.web.dev/analysis/https-sota411-me/cvp9qnax2o?form_factor=desktop)の公開レポートで100点を確認した. 既存テスト29件に加え, 幅1440 / 390 / 320pxとフォント遅延時の表示を検証した.

モバイル測定はMoto G Powerエミュレーション・低速4G・初回読み込みのラボ条件である. PSIにCrUXの実利用者データは表示されなかった. [スコアは測定条件で変動する](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring). ここでの100点は当時のトップページの測定結果である.
