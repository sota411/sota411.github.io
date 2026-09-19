# sota411.github.io

sota411 の静的サイト用リポジトリです。ルートの `index.html` と `assets/weave/` でポートフォリオを構成し、`articles/` では Markdown から記事 HTML を生成します。`capture-worker/` には `capture.sota411.me` で動かす Cloudflare Worker を置いています。

## 構成

- `index.html`: 公開サイトのトップページです。Works のカードは静的 HTML で配信し、記事一覧だけを `publish.py` で更新します。
- `assets/weave/site.css`、`site.js`: 文字と線画の配置、スクロールに連動する彩色、作品が一列に揃う動きを扱います。
- `img/sig-weave.png`、`img/sig-11.png`、`img/sig-19.png`、`img/sig-20.png`: 選定した線画の透過素材です。後ろ姿は冒頭、寝そべる姿は Works、丸まった姿は Notes、横顔は About と Contact に配置しています。
- `_astro/`: 記事ページなどが使用する既存の配信資産です。トップページではローカルフォントを使用します。
- `articles/`: 記事の Markdown、生成済み HTML、記事用テンプレートを置きます。詳しくは `articles/README.md` を参照してください。
- `capture-worker/`: Vault への URL やメモ保存、自己理解質問、学習ページを扱う Worker です。詳しくは `capture-worker/README.md` を参照してください。
- `publish.py`: `articles/*.md` から記事 HTML とトップページの記事一覧を更新します。

## コマンド

```bash
python3 publish.py
npm run site:test
npm run capture:test
npm run questions:check
```

`site:test` は、作品とプロフィールの導線、記事一覧の生成用マーカー、フォントと画像の読み込み、JavaScript の配信サイズを検証します。

## ポートフォリオの表示確認

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

`http://127.0.0.1:8765/` で確認できます。名前と英語見出しは Barlow 700、日本語は Noto Sans JP の本文500・見出し700を使います。冒頭には名前を小さく中央に置き、その下のシグと風景がスクロールに合わせて彩色されます。逆スクロールでは元の線画へ戻ります。

Works は4作品を散らして配置し、中央のシグが彩色された後に、スクロールで横一列へ揃えます。この動きは幅1050pxを超え、高さ650px以上の画面で使います。幅1050px以下では横にスワイプできる一覧にし、次の作品を一部見せています。作品にキーボードで移動すると、その作品が見える位置へ送ります。

About と Notes は、幅700pxを超える画面では左にシグ、右に本文を置きます。700px以下では縦に並べます。Contact は見出し、シグ、メール、SNSリンクを同じ画面にまとめています。背景は一色に揃え、本文と作品画像の周りに余白を取っています。

配色は紙色 `#F5F5EF`、濃紺 `#24344B`、青 `#3D62B4`、赤 `#AE4946` の4色です。基準値を CSS の `:root` にまとめ、青をリンク、赤を補助ラベルとフォーカス枠に使います。罫線などの濃淡は標準の [color-mix()](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/color-mix) で作ります。技術名はスキルの一覧に集約しています。

記事は初めに3件を表示し、ボタンで全件の表示と折り畳みを切り替えます。記事を展開しても、Notes の彩色は同じスクロール位置で変わりません。プロフィールの事実、作品のリンク、記事本文は今回の変更対象に含めていません。

上部の「Motion on」で彩色と作品の移動を停止できます。停止時もページの高さを保ち、閲覧位置のずれを防ぎます。端末が動きの軽減を指定している場合は、冒頭と作品を長く留めずに表示します。JavaScript が無効でも作品、プロフィール、全記事を閲覧できます。動きを軽減する場合と JavaScript が無効な場合、小さい画面の作品は縦に並びます。

彩色には SVG のマスク、作品の配置には CSS transform を使い、スクロールの更新を requestAnimationFrame にまとめています。横方向の操作にはブラウザ標準のスクロールを使います。新しい実行時依存は追加していません。

Playwright CLI を使える環境では、プレビューを起動した後にブラウザの操作も確認できます。

```bash
playwright-cli -s=weave open http://127.0.0.1:8765
playwright-cli -s=weave run-code --filename=site-test/weave-browser-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-design-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-scroll-check.js
playwright-cli -s=weave close
```

これらの確認では、彩色と作品の移動、逆スクロール、キーボード操作、動きの停止、記事の展開、JavaScript無効時の閲覧を検査します。見出しの太さ、Contact の表示位置、About の固定表示も検査し、PC、短い画面、幅390px・320pxの画像を `output/playwright/gallery/` に保存します。文字や線画の重なりは保存画像を目視で確認します。スマートフォンの実機確認は別途必要です。

## 見せ方の調査と採用した点

- [Hishaamのポートフォリオ映像](https://x.com/intaqon/status/2094365367527166419)を参考に、控えめな名前とナビゲーション、散らした作品画像、横一列のギャラリーを採用しました。
- [スクロール連動の解説](https://www.joshwcomeau.com/animation/scroll-driven-animations/)を参考に、通常のスクロールの進行と画面全体の構図を結びつけています。[ScrollTimelineの互換性](https://developer.mozilla.org/en-US/docs/Web/API/ScrollTimeline)も確認し、既存の requestAnimationFrame を継続して使っています。
- SHIG の[52](https://www.sociomedia.co.jp/9519)・[64](https://www.sociomedia.co.jp/9711)・[85](https://www.sociomedia.co.jp/9816)を参照し、横に続く作品の手がかり、逆スクロールで元へ戻る動き、作品が同じ基準線に揃う配置に反映しています。

名前と見出しの太さは保ち、文字のサイズを抑えました。作品画像と彩色を中心に据え、プロフィールや経歴、記事一覧は短い間隔で読み進められる構成にしています。

Cloudflare Worker の開発と deploy は次の npm script を使います。

```bash
npm run capture:dev
npm run capture:deploy
```

## README freshness hook

大きい staged diff を commit するときに、README の更新漏れを検知する pre-commit hook です。既定では、staged diff が 50 行以上で、README の staged 変更がない場合に commit を止めます。

このマシン全体では、Git の global hooksPath で設定済みです。`~/.config/git/hooks/pre-commit` が `~/.config/git/hooks/readme_freshness_hook.py` を呼び出します。

```bash
git config --global --get core.hooksPath
```

commit 時の検査だけを手動で実行する場合:

```bash
python3 ~/.config/git/hooks/readme_freshness_hook.py
```

環境変数で挙動を調整できます。

- `README_HOOK_MAX_CHANGED_LINES`: 大きい差分とみなす行数です。既定値は `50` です。
- `README_HOOK_BINARY_FILE_WEIGHT`: バイナリ差分 1 ファイルを何行相当として数えるかを指定します。既定値は `1000` です。
- `README_HOOK_PATHS`: 検査対象 README を `:` 区切りで指定します。未指定の場合は、Git 管理対象と未追跡ファイルから `README*` を自動検出します。
- `README_HOOK_UPDATE_COMMAND`: 大きい差分で README が未更新のときに実行するコマンドです。コマンドが README を変更した場合、hook は README だけを stage して commit を続行します。

README の内容は hook が推測して書きません。更新コマンドを指定しない場合は、該当 README を手で更新して `git add` してください。
