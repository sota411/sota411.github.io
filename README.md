# sota411.github.io

sota411 のポートフォリオです。冒頭では、1枚の3×3ポスターをスクロール量に合わせて9コマに切り替えます。続いて、制作物、プロフィール、インターンシップ、資格・称号、記事、連絡先を掲載しています。`capture-worker/` には `capture.sota411.me` で動かす Cloudflare Worker を置いています。

## 構成

- `index.html`: 公開サイトのトップページです。Works のカードは静的 HTML で配信し、記事一覧だけを `publish.py` で更新します。
- `site-src/motion.css` / `motion.js`: ページの見た目とスクロール演出です。ブラウザー標準のスクロール、`position: sticky`、`requestAnimationFrame` を使います。
- `img/sig/motion-poster.png`: この会話で生成したシグをモチーフにしたポスターです。元の1254×1254px画像を変更せずに使用し、左上から右下へ順に表示します。サムネイルにも同じ画像を使います。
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

`site:test` は、ポスターの先読み・寸法・容量、ローカルフォント、レスポンシブ画像、主要JavaScriptの容量、記事一覧の更新境界を検証します。

## ローカルで見る

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

ブラウザーで `http://127.0.0.1:8765/` を開いてください。下へスクロールするとコマが進み、上へ戻すと逆にたどれます。下部のサムネイルからコマを選ぶこともできます。「制作したものを見る」から、演出を飛ばして作品一覧へ移動できます。

「動きを減らす」を選ぶと、9コマ全体の静止画に切り替え、冒頭の長いスクロール区間を解除します。OSの「視差効果を減らす」設定でも同じ表示になります。JavaScriptが無効な場合も、ポスターと本文を表示します。

ブラウザーの操作確認には、インストール済みのPlaywright CLIを使います。上のサーバーを起動した状態で、リポジトリのルートから実行してください。

```bash
mkdir -p output/sig-portfolio
playwright-cli --session sig-check open http://127.0.0.1:8765/
playwright-cli --session sig-check run-code "$(cat site-test/scroll-browser-check.js)"
playwright-cli --session sig-check close
```

9コマの切り替えと逆方向へのスクロール、コマ選択、作品への移動、スマホ幅、動きを減らす設定、JavaScriptなしの表示を確認し、スクリーンショットを `output/sig-portfolio/` に保存します。実行中に失敗した場合も、最後の `close` で検証用ブラウザーを閉じてください。

## 演出を調整する

- 配色とスクロール区間の長さは `site-src/motion.css` で変更します。既定の長さは `440svh` です。
- ポスターを差し替える場合は、正方形の3×3構成を使い、`index.html` の画像寸法と代替テキストも更新してください。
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
