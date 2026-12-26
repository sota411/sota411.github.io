# フォントの配信元

Google SansのLatin可変フォント（400–700）を、Google Fontsが生成したWOFF2のまま保存しています。日本語には端末の書体を使用します。

- CSS: https://fonts.googleapis.com/css2?family=Google+Sans:wght@400..700&display=optional
- WOFF2: https://fonts.gstatic.com/s/googlesans/v71/4UasrENHsxJlGDuGo1OIlJfC6l_24rlCK1Yo_Iqcsih3SAyH6cAwhX9RPjIUvbQoi-E.woff2
- ライセンス: https://github.com/google/fonts/blob/main/ofl/googlesans/OFL.txt
- 取得日: 2026-10-10
- SHA-256: `0feef32352366fe225c73de9d355e8922f18cb5eb48e445c71e97388e4f71d98`

フォントを更新する場合は、ファイル名の版とCSSの参照を合わせて変更してください。

## Latin Modern Math（記事の数式用）

TeX Live の `lm-math` パッケージに含まれる `latinmodern-math.otf`（Version 1.959）を `woff2_compress` で WOFF2 化して保存しています。記事詳細ページ専用スタイル（`_astro/articles-custom.css`）から `.article-page__body math` にのみ適用し、トップページでは読み込みません。

- 元ファイル: `/usr/share/texmf-dist/fonts/opentype/public/lm-math/latinmodern-math.otf`（Version 1.959）
- ライセンス: GUST Font License（`GUST-FONT-LICENSE.txt`、参照先 https://tug.org/fonts/licenses/GUST-FONT-LICENSE.txt ）
- 変換日: 2026-12-26
- WOFF2 SHA-256: `ac13e97f20e9426a184f9e85217596bcee82db6b2a4c4366aa338eeeb630e55e`
