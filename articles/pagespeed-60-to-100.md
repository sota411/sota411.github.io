---
title: ポートフォリオのPageSpeed Insightsを60点台から100点へ改善した記録
date: 2026-10-10
description: ポートフォリオの初期描画をボトルネックの切り分けによって改善し, PageSpeed Insightsで100点を達成するまでの試行錯誤の記録.
---

ポートフォリオサイト（sota411.me）のトップページを対象に, Codexでボトルネックを調査して修正を重ねた. 改善前と改善後の比較は次のとおりである. ここでLCPは, 画面内の大きな要素が表示されるまでの時間を指す.

<div class="article-table" role="region" aria-label="モバイルの改善前と改善後" tabindex="0"><table style="min-width:0"><caption>モバイルの改善前と改善後</caption><thead><tr><th scope="col">指標</th><th scope="col">改善前</th><th scope="col">改善後</th></tr></thead><tbody><tr><th scope="row">パフォーマンス</th><td>61点</td><td>100点</td></tr><tr><th scope="row">表示時間（LCP）</th><td>6.6秒</td><td>1.4秒</td></tr></tbody></table></div>

<figure><a href="images/pagespeed-100-mobile.jpg"><img src="images/pagespeed-100-mobile.jpg" width="618" height="708" alt="改善後のトップページの公開PSIモバイル測定. すべての評価カテゴリが100点" loading="lazy" decoding="async"></a></figure>

## 画像の最適化とレイアウト移動の抑制

Notesの画像で`loading="lazy"`をJavaScriptで`eager`へ上書きしていた処理を削除し, 制作実績の画像をAVIFへ変換した（非対応環境用にWebPも維持）.

しかし, 画像を軽量化した後の公開測定でスコアは悪化した. HTML/CSSの初期位置とJavaScript初期化後の位置が食い違い, Workspace要素が表示直後に移動していたためである. 初期表示のtransform指定と要素サイズをJavaScriptの計算結果へ揃え, 表示後の移動を抑えた.

また, LCP候補となっていた小さなSVGロゴは, `link rel="preload"`を指定しても外部ネットワークからの取得待ちが残っていた. ビルド時にHTMLへdata URLとして直接埋め込み, 外部ファイルの取得を省いた.

## 40本あったアイコン通信の共通SVG集約

Skillsセクションでは技術アイコンの個別リクエストが多く, アイコン自体の表示に時間がかかっていた.

<figure><a href="images/pagespeed-skills.jpg"><img src="images/pagespeed-skills.jpg" width="1100" height="587" alt="公開サイトのSkills and toolsの見出しとLanguagesのロゴ" loading="lazy" decoding="async"></a></figure>

個別配信を解消するため, すべてのアイコンを単一のSVGファイル（`tech-icons.svg`）へ集約した. `<view>`要素とURLフラグメントを組み合わせ, 1つのファイルから必要な図柄を指定して表示する.

<figure><a href="diagrams/pagespeed-sprite.html"><img src="diagrams/pagespeed-sprite.png" width="960" height="744" alt="1つのSVGからPython, TypeScript, Goのviewを選んで各imgへ表示する仕組み" loading="lazy" decoding="async"></a></figure>

既存の`<img>`タグとalt属性を保ったまま, Skillsセクションの取得を40リクエストから1リクエストへ削減した.

## 非同期CSS分割の撤回

ファーストビューに必要なCSSのみをHTMLに残し, 残りを非同期取得する案を試した. HTMLの容量は減ったものの, 追加CSSの取得・適用待ちと, それを待つJavaScript処理が増え, 公開測定も悪化した. このため, 共通CSS全体をHTMLへ埋め込む構成へ戻した.

## キャッシュの適用と残った初期描画の遅れ

Raspberry PiのNGINXでHTTP/2, 圧縮, 公開ファイルのキャッシュを有効化し, 前段にCloudflareを配置した.

<figure><a href="diagrams/pagespeed-delivery.html"><img src="diagrams/pagespeed-delivery.png" width="960" height="1000" alt="ブラウザーからCloudflare, NGINXを経由し, 公開ファイルはGitHub Pages, 履歴書・APIはバックエンドへ届く配信経路" loading="lazy" decoding="async"></a></figure>

Cloudflareのキャッシュは指定した公開パスへの匿名GET・HEADに限定し, Cookie・認証付きリクエストと履歴書・APIを除外した. 静的画像のキャッシュHITを確認できたが, 初期描画が遅い測定が残ったため, フォントの取得を調べることにした.

## フォント配信の見直しとJavaScript初期化の遅延

開発環境のLighthouseでGoogle Fontsへの通信を遮断したところ, 初期描画が大幅に早まった. 日本語Webフォントの使用文字サブセット案は, 文字追加時の保守が必要になるため見送った.

欧文フォント（Google Sansの公式Latin WOFF2）を自サイトから配信し, 日本語は端末のフォントを使用する構成へ変えた. 日本語の見た目は端末ごとに異なる. あわせてCSSに[`font-display: optional`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display)を指定し, フォント取得が遅れたときの書体切り替えを抑えた.

<figure><a href="diagrams/pagespeed-font.html"><img src="diagrams/pagespeed-font.png" width="960" height="880" alt="最終構成. 同一オリジンのLatin WOFF2と端末の日本語フォントを使う" loading="lazy" decoding="async"></a></figure>

同じ変更で, 位置計算やアニメーション初期化の前にブラウザーへ描画機会を与えるため, 処理を[`requestAnimationFrame`](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)を重ねた後へ移した.

```js
await new Promise(resolve =>
  requestAnimationFrame(() => requestAnimationFrame(resolve))
);
```

フォント配信とJavaScript初期化順序の変更を同時に適用し, 公開測定で改善を確認した.

## その他の調整と公開測定結果

SEOとアクセシビリティの項目についても, canonicalとrobots.txtの整備, 見出し階層やコントラストの修正, 縮小中のFinder内でのフォーカス制御を反映した. 既存の自動テストに加え, PC表示, 狭いモバイル幅, フォント取得遅延, キーボード操作, JavaScript無効時の表示を確認した.

2026-10-10にトップページを測定した公開レポートは以下のとおりである. モバイルは低速4G通信・初回読み込みを想定したラボ測定であり, スコアは閲覧環境によって変動する.

- [改善前の初回レポート（モバイル）](https://pagespeed.web.dev/analysis/https-sota411-me/1gvwa0dn2n?form_factor=mobile)
- [改善後の最終レポート（モバイル）](https://pagespeed.web.dev/analysis/https-sota411-me/cvp9qnax2o?form_factor=mobile)
- [改善後の最終レポート（PC）](https://pagespeed.web.dev/analysis/https-sota411-me/cvp9qnax2o?form_factor=desktop)
