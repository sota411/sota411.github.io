# sota411.github.io

sota411 のポートフォリオです。ページ全体にシグをモチーフにしたSVGの背景を配置し、スクロールに合わせて全身の10コマ、カメラ、エフェクトを動かします。制作物、プロフィール、インターンシップ、資格・称号、記事、連絡先を掲載しています。`capture-worker/` には `capture.sota411.me` で動かす Cloudflare Worker を置いています。

## 構成

- `index.html`: 公開サイトのトップページです。Works のカードは静的 HTML で配信し、記事一覧だけを `publish.py` で更新します。
- `site-src/motion.css` / `motion.js`: ページの見た目とスクロール演出です。ブラウザー標準のスクロール、固定背景、`requestAnimationFrame`、CSSの回転を使います。
- `img/sig/action/source-atlas.png`: 元のポスターの中央のカットから生成した、溜め・跳躍・空中回転・手前への突き出し・着地を描いた10枚の原画です。
- `img/sig/action/frame-*.png` / `frame-*.svg`: 原画を切り出した画像と、画素の色を保ったSVGパスです。`frames.json` に寸法と比較結果を記録しています。
- `site-src/vectorize-sequence.py`: 上記のSVGを生成し、原寸で元画像と画素比較するスクリプトです。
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

`site:test` は、背景の先読み・原画10枚のSVG形式・寸法・容量、ローカルフォント、レスポンシブ画像、主要JavaScriptの容量、記事一覧の更新境界を検証します。

## ローカルで見る

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

ブラウザーで `http://127.0.0.1:8765/` を開いてください。ページの先頭から末尾までのスクロール量に合わせて全身のポーズとカメラが変わり、上へ戻すと元の姿勢に戻ります。「制作したものを見る」から作品一覧へ移動できます。

「動きを止める」を選ぶと、その姿勢で背景が止まります。OSの動きを減らす設定にも従います。JavaScriptが無効な場合は、最初のSVGと本文を表示します。

ブラウザーの操作確認には、インストール済みのPlaywright CLIを使います。上のサーバーを起動した状態で、リポジトリのルートから実行してください。

```bash
mkdir -p output/sig-background
playwright-cli --session sig-check open http://127.0.0.1:8765/
playwright-cli --session sig-check run-code "$(cat site-test/scroll-browser-check.js)"
playwright-cli --session sig-check close
```

ページ全体での背景表示、連続した回転と逆方向へのスクロール、作品への移動、スマホ幅、動きを減らす設定、JavaScriptなしの表示を確認します。Chromiumでも原画10枚とSVGを原寸で画素比較します。スクリーンショットを `output/sig-background/` に保存します。実行中に失敗した場合も、最後の `close` で検証用ブラウザーを閉じてください。

## 確認版の範囲と再生成

生成した原画10枚をすべて表示に使います。ポーズは10段階で切り替え、コマの間でもカメラの位置・拡大率・傾き、円弧、集中線を連続的に動かします。コマの切り替えには斜めの図形によるワイプを重ね、赤い手を突き出す場面と着地には別の衝撃エフェクトを付けています。全身の形そのものを連続的に補間する方式ではありません。100枚以上の中間原画はまだ制作していません。

SVGは各画素の色をパスとして保存し、画像を埋め込んでいません。10枚すべてで、生成原画と原寸でRGBの差分が0であることを確認しています。ただし、滑らかなベジェ曲線による描き直しではありません。原画は約397px角なので、拡大すると画素の輪郭が見えます。

この方式は原画の細部を残せますが、10枚のSVGを合わせて非圧縮約14MBあります。100枚へ拡張する前に、原画の解像度とSVGの容量・編集方法を見直す必要があります。

再生成には、この端末にあるPython、Pillow、NumPy、`rsvg-convert`を使います。サイトの実行依存は追加していません。

```bash
python3 site-src/vectorize-sequence.py
```

- 背景とエフェクトの配置は `site-src/motion.css`、10コマのカメラ位置は `site-src/motion.js` の `camera` で変更します。
- 原画を差し替える場合は、同じ動作の5列×2行の画像を使い、各コマの境界とキャラクターの収まりを目視で確認してください。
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
