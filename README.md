# sota411.github.io

sota411 の静的サイト用リポジトリです。ルートの `index.html` と `assets/weave/` でポートフォリオを構成し、`articles/` では Markdown から記事 HTML を生成します。`capture-worker/` には `capture.sota411.me` で動かす Cloudflare Worker を置いています。

## 構成

- `index.html`: 公開サイトのトップページです。Works のカードは静的 HTML で配信し、記事一覧だけを `publish.py` で更新します。
- `assets/weave/site.css`、`site.js`: 紙の質感と複数の線が交差する画面、線を描く演出、作品への反応、スクロール時の表示を扱います。線の形状は `index.html` 内の SVG にあります。
- `img/sig-weave.png`、`img/sig-11.png`、`img/sig-19.png`、`img/sig-20.png`: 選定した線画の透過素材です。後ろ姿は導入、寝そべる姿は作品のデモ、丸まった姿は調査記事、横顔は連絡先に配置しています。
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

`http://127.0.0.1:8765/` を開くと、6本の線が時間差で描かれます。作品にポインターを重ねるかキーボードでフォーカスすると、対応する色の線が反応します。下部の「Motion on」で動きを停止でき、端末の「視差効果を減らす」設定も尊重します。JavaScript が無効でも作品、プロフィール、全記事を閲覧できます。

Worksでは、スクロールに合わせてVS Code拡張の試作過程を見せます。ウィンドウの名前を押すと前面へ移動し、色分けのオン・オフや選択中の色を切り替えられます。これは記事に記載した着色の考え方を試すための表示サンプルで、実際のエディタや外部サービスには接続しません。Notesには通知バッジの調査を紹介し、各作品にも用途と確認できた実装上の工夫を追加しています。

描画には SVG と [Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API)、表示範囲の判定には IntersectionObserver を使用しています。画面外と非表示タブでは動きを一時停止します。既存の静的 HTML で実現できるため、新たな実行時依存は追加していません。

Playwright CLI を使える環境では、プレビューを起動した後にブラウザの操作も確認できます。

```bash
playwright-cli -s=weave open http://127.0.0.1:8765
playwright-cli -s=weave run-code --filename=site-test/weave-browser-check.js
playwright-cli -s=weave close
```

この確認では、線の描画、マウスとキーボードの操作、スクロールを戻したときの描画、デモの選択と色変更、作品と連絡先への移動、停止と再開、記事の展開、320〜1536px の横幅、動きを減らす設定、JavaScript 無効時の表示を検査します。スマートフォンの実機確認は別途必要です。

## 見せ方の調査と採用した点

- [Bruno Simonのポートフォリオ](https://bruno-simon.com/)では、訪問者が操作しながら作品を探せます。その考え方を、実際の制作物の仕組みを試せるデモへ取り入れました。
- [Josh W. ComeauのSVG解説](https://www.joshwcomeau.com/svg/interactive-guide-to-paths/)は、説明と操作できる例を組み合わせています。このページでは、色分けの理由を読みながら、その違いを手元で確かめられる構成にしました。
- [スクロール連動の解説](https://www.joshwcomeau.com/animation/scroll-driven-animations/)を参考に、通常のスクロールと連動して線を描き、ウィンドウの重なりを変えています。[ScrollTimelineの互換性](https://developer.mozilla.org/en-US/docs/Web/API/ScrollTimeline)も確認し、既存のrequestAnimationFrameとWeb Animations APIで実装しました。
- [NN/gのモーション設計](https://www.nngroup.com/articles/animation-purpose-ux/)に沿い、動きは場面の進行と操作への応答に結びつけています。停止中もデモを操作でき、戻るスクロールでは線の描画も逆に進みます。SHIGの[63](https://www.sociomedia.co.jp/9675)・[64](https://www.sociomedia.co.jp/9711)・[94](https://www.sociomedia.co.jp/9894)を、連続した変化、往復の動き、名前のある標準ボタンの確認に使いました。

作品紹介の根拠は既存の作品説明と `articles/vscode-theme-changer.md`、調査の紹介は `articles/piko-notification-investigation.md` です。来訪者の記憶に残るかどうかは、今回の実装確認だけでは検証していません。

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
