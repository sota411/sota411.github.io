# sota411.github.io

sota411 のポートフォリオです。ページ全体にシグをモチーフにしたSVGの背景を配置し、スクロールに合わせて全身の輪郭、カメラ、エフェクトを連続的に動かします。制作物、プロフィール、インターンシップ、資格・称号、記事、連絡先を掲載しています。`capture-worker/` には `capture.sota411.me` で動かす Cloudflare Worker を置いています。

## 構成

- `index.html`: 公開サイトのトップページです。Works のカードは静的 HTML で配信し、記事一覧だけを `publish.py` で更新します。
- `site-src/motion.css` / `motion.js`: ページの見た目とスクロール演出です。ブラウザー標準のスクロール、固定背景、`requestAnimationFrame`、CSSの回転を使います。
- `img/sig/rig.svg`: 元の立ち姿を曲線でトレースした、約21KBの背景用SVGです。白・紺・水色・赤の4色で描いています。
- `site-src/sig-rig.js`: 足首・膝・腰・肩・頭など19の制御点を使って、全身の輪郭を変形します。溜め、伸び上がり、離地、着地、立ち姿への復帰を6つの姿勢で指定しています。
- `site-src/build-sig-rig.py`: 生成原画から色ごとの輪郭を抽出し、Potraceで曲線に変換します。
- `img/sig/action/`: 以前に生成した10コマと画素単位のSVGを、原画と比較用の資料として保存しています。現在の背景は `frame-01.png` を元にしています。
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

ブラウザーで `http://127.0.0.1:8765/` を開いてください。ページの先頭から末尾までのスクロール量に合わせて全身のポーズとカメラが変わり、上へ戻すと元の姿勢に戻ります。「制作したものを見る」から作品一覧へ移動できます。

「動きを止める」を選ぶと、その姿勢で背景が止まります。OSの動きを減らす設定にも従います。JavaScriptが無効な場合は、最初のSVGと本文を表示します。

ブラウザーの操作確認には、インストール済みのPlaywright CLIを使います。上のサーバーを起動した状態で、リポジトリのルートから実行してください。

```bash
mkdir -p output/sig-vector
playwright-cli --session sig-check open http://127.0.0.1:8765/
playwright-cli --session sig-check run-code "$(cat site-test/scroll-browser-check.js)"
playwright-cli --session sig-check close
```

ページ全体での背景表示、連続した回転と逆方向へのスクロール、作品への移動、スマホ幅、動きを減らす設定、JavaScriptなしの表示を確認します。100位置で身体の輪郭が変わること、近接する位置で形が飛ばないこと、最後に元の輪郭へ戻ることをChromiumで確認します。スクリーンショットを `output/sig-vector/` に保存します。実行中に失敗した場合も、最後の `close` で検証用ブラウザーを閉じてください。

## 確認版の範囲と再生成

今回は、1枚の立ち姿を元にした「溜めて跳び、着地する」動作を制作しています。膝と腰を沈め、伸び上がって離地し、髪と服の裾にも追従する動きを付けています。ポーズ間では同じSVGの曲線を変形させます。

このSVGは画素の小さな四角形を並べたものではなく、拡大して描画できる曲線です。原画の輪郭をトレースし、塗りを4色に整理しています。原画との画素一致は保証していません。原画の顔・衣装・手足と、実際の表示サイズでの輪郭を目視で確認しています。空中での一回転や、大きく奥行きが変わる姿勢には追加の作画が必要です。

再生成には、この端末にあるPython、Pillow、NumPy、OpenCV、[Potrace](https://potrace.sourceforge.net/)を使います。Web側には新しい依存パッケージを追加していません。輪郭の変形は、[Moving Least Squaresの論文](https://www.cs.rice.edu/~jwarren/research/mls.pdf)のアフィン変形に基づいています。各制御点の影響を初期化時に計算し、再生中はその値を再利用します。

```bash
python3 site-src/build-sig-rig.py
```

- 色とエフェクトの配置は `site-src/motion.css` で変更します。キャラクターとエフェクトの4色をそろえてください。
- 動作は `site-src/sig-rig.js` の `controls` と `poses`、カメラは `site-src/motion.js` で調整します。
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
