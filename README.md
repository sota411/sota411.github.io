# sota411.github.io

sota411 のポートフォリオです。制作物、プロフィール、インターンシップ、資格・称号、記事、連絡先を掲載しています。背景には、シグをモチーフにした抽象ポスターの色面、円弧、斜めの床、長い影を配置しています。16個の部品がスクロールに合わせて別々に動きます。`capture-worker/` には `capture.sota411.me` で動かす Cloudflare Worker を置いています。

## 構成

- `index.html`: 公開サイトのトップページです。Works のカードは静的 HTML で配信し、記事一覧だけを `publish.py` で更新します。
- `site-src/motion.css` / `motion.js`: ページの見た目とスクロール演出です。ブラウザー標準のスクロール、固定背景、`requestAnimationFrame`、SVGの座標と曲線を使います。
- `img/sig/poster-stage.svg`: 約22KBの背景用SVGです。真っ白・紺・水色・赤の4色で描いています。
- `site-src/sig-parts.js`: シグの胴体、左右の脚、膝、足首、腕、手、頭、髪の10部位を動かします。親の関節に子の関節が追従し、7つの姿勢の間を曲線で補間します。
- `img/sig/motion-poster.png`: 参照元の3×3ポスターです。上段中央の大きな赤い円と小さな人物を元に、ページの背景を構成しています。
- `site-src/build-poster-stage.py`: 元のポスターから人物を抽出し、円弧や床などの独立した部品と組み合わせます。輪郭の変換には `build-sig-rig.py` の共通処理を使います。
- `img/sig/action/`、`img/sig/rig.svg`、`site-src/sig-rig.js`: 以前の全身アニメーションの資料です。現在のページでは読み込みません。
- `_astro/`: 既存の配信資産です。トップページではローカルのBarlowフォントを使います。旧3DページのJavaScriptは読み込みません。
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

`site:test` は、背景の先読み・曲線のSVG形式・容量、ローカルフォント、レスポンシブ画像、主要JavaScriptの容量、記事一覧の更新境界を検証します。

## ローカルで見る

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

ブラウザーで `http://127.0.0.1:8765/` を開いてください。ページの先頭から末尾までのスクロール量に合わせて、背景の円弧や床が動きます。上へ戻すと同じ構図に戻ります。「制作したものを見る」から作品一覧へ移動できます。

「動きを止める」を選ぶと、その位置で背景が止まります。OSの動きを減らす設定にも従います。JavaScriptが無効な場合は、最初のSVGと本文を表示します。

ブラウザーの操作確認には、インストール済みのPlaywright CLIを使います。上のサーバーを起動した状態で、リポジトリのルートから実行してください。

```bash
mkdir -p output/poster-space
playwright-cli --session sig-check open http://127.0.0.1:8765/
playwright-cli --session sig-check run-code "$(cat site-test/scroll-browser-check.js)"
playwright-cli --session sig-check close
```

ページ全体での背景表示、部品ごとの動きと開始タイミング、帯の変形、逆方向へのスクロール、作品への移動、スマホ幅、動きを減らす設定、JavaScriptなしの表示をChromiumで確認します。101か所のスクロール位置で人物の大きさと関節の角度を確認し、隣の位置で姿勢が飛ばないことを検証します。停止操作で人物の関節も止まることを確認します。スクリーンショットを `output/poster-space/` に保存します。実行中に失敗した場合も、最後の `close` で検証用ブラウザーを閉じてください。

## 確認版の範囲と再生成

元のポスターの大きな色面と白い余白を、ページ全体の背景に使っています。人物は小さく配置し、本文を読む領域には白い面を重ねています。

背景は赤い円、外周の弧、水色の線、床、白い切れ目、断片、影、人物の16部品です。それぞれの動き始め、方向、速度を変え、手前の帯は頂点の位置も変えます。静止画のコマ数には依存せず、スクロール位置から座標を連続的に計算します。

人物の内側も10部位に分け、脚を曲げて踏み替え、赤い腕を振り、頭と髪が遅れて動くようにしています。元の輪郭をSVGのクリップで分け、関節の重なりと、頭の下に隠れていた服を補っています。正面や背面への向きの変更には追加の作画が必要です。

人物の輪郭は元の上段中央のカットを曲線としてトレースしています。背景全体はWeb用に再構成しているため、元画像と画素単位で一致するものではありません。構図と本文の読みやすさは実際の表示で確認します。

再生成には、この端末にあるPython、Pillow、NumPy、OpenCV、[Potrace](https://potrace.sourceforge.net/)を使います。Web側には新しい依存パッケージを追加していません。

```bash
python3 site-src/build-poster-stage.py
```

- 初期の構図と身体の分割は `site-src/build-poster-stage.py`、背景の動作は `site-src/motion.js`、人物の姿勢は `site-src/sig-parts.js` で調整します。
- 本文の配置と白い面は `site-src/motion.css` で変更します。背景とページの4色をそろえてください。
- 記事一覧の `ARTICLES_START` / `ARTICLES_END` コメントは、`publish.py` が使うため残してください。

操作の設計では、[SHIG 7「ユーザーの主導権」](https://www.sociomedia.co.jp/9058)に沿って作品への直接移動と演出の切り替えを用意し、[SHIG 64「トランジションは両方向につける」](https://www.sociomedia.co.jp/9711)に沿ってスクロールを戻したときの表示をそろえています。実装にはMDNの [`position`](https://developer.mozilla.org/en-US/docs/Web/CSS/position)、[`requestAnimationFrame`](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)、[`prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) を参照しています。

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
