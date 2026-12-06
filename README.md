# sota411.github.io

sota411 の静的サイト用リポジトリです。ルートの `index.html` と `assets/weave/` でポートフォリオを構成し、`articles/` では Markdown から記事 HTML を生成します。`capture-worker/` には `capture.sota411.me` で動かす Cloudflare Worker を置いています。

## 構成

- `index.html`: ポートフォリオの本文です。作品、プロフィール、経歴は静的 HTML で配信し、記事一覧を `publish.py` で更新します。
- `assets/weave/site.css`、`site.js`: レイアウト、ウィンドウの拡大、インターンシップの切り替え、線画の彩色を扱います。
- `img/companies/`: 参加先企業の公式ロゴを置きます。取得元は [SOURCES.md](img/companies/SOURCES.md) に記録しています。
- `img/sig-19.png`、`img/sig-20.png`: 選定した線画です。Notes と About に配置しています。
- `img/sig-11.png`: Contactに配置する横たわったシグの線画です。暗い背景に合わせてCSSで白い線にしています。
- `img/discord-translate.svg`、`img/discord-translate-architecture.svg`: 翻訳Botの紹介用ビジュアルと、資料として保管している構成図です。[出典と表示例の説明](img/discord-translate-SOURCES.md)を参照してください。
- `img/linkzip.png`、`img/linkzip-mobile.png`: 公開中のLinkZip StreamのPC・スマホ画面です。[出典](img/linkzip-SOURCES.md)を記録しています。
- `_astro/`: 記事ページなどが使用する既存の配信資産です。
- `articles/`: 記事の Markdown、生成済み HTML、テンプレートを置きます。詳しくは `articles/README.md` を参照してください。
- `capture-worker/`: Vault への URL・メモ保存、自己理解質問、学習ページを扱います。詳しくは `capture-worker/README.md` を参照してください。
- `mycareer/`: 1on1共有用のキャリア観ロジックツリー（`noindex, nofollow`、標準 HTML / CSS / ES Modules 構成）を置いています。
- `mycareer/teeth/`: 歯牙形状による本人認証の研究紹介スライド（`noindex, nofollow`、自己完結 HTML とローカル画像 `./assets/`）を置いています。
- `publish.py`: 記事 HTML とトップページの記事一覧を更新し、共通CSSと冒頭のSVG画像をトップページに埋め込みます。

## コマンド

```bash
python3 publish.py
npm run site:test
npm run capture:test
npm run questions:check
```

`site:test` は、作品とプロフィールの導線、記事一覧の生成用マーカー、フォントと画像の読み込み、JavaScript の配信サイズを検証します。

共通CSSを変更した場合は、`assets/weave/site.css` を編集してから `python3 publish.py` を実行してください。トップページへ同じCSSを埋め込むことで、初期表示時の追加の読み込みを減らしています。記事詳細は共通CSSファイルを直接読み込みます。

公開サイトはRaspberry PiのnginxとCloudflareを経由して配信します。匿名のGET/HEADに限り、トップページ、共通のCSS/JavaScript、Skillsの画像、ページで使う既存画像と欧文フォントを、配信元のCache-Controlに従って保存します。履歴書・API・認証やCookieのある要求はCloudflareのキャッシュ対象外です。画像やフォントを追加したときはキャッシュルールの対象パスも確認してください。公開後は最大約20分の反映待ちを見込み、新しいHTMLが配信されていることを確認してください。

公開ページのメール表示は保持し、Cloudflareによる解析スクリプトの自動追加は停止しています。

冒頭のDiscord Translate画像も、`img/discord-translate.svg` から同じ処理で埋め込みます。この画像を変更した場合も `python3 publish.py` を実行してください。

トップページの欧文には、Google SansのLatin可変フォントをサイト内から配信します。日本語には端末の書体を使います。欧文フォントは `font-display: optional` とし、読み込みが遅い初回アクセスではシステム書体を維持します。配信元とライセンスは `assets/weave/fonts/` に保存しています。スクロール演出の位置計算は、最初の描画後に始めます。

技術ロゴは、同じ処理で `assets/weave/tech-icons.svg` の1ファイルにまとめます。追加・変更するときは、画像の `data-tech-src` に `img/tech/` の元ファイルを指定してから生成してください。生成物を直接編集する必要はありません。URLに内容のハッシュを含め、更新後に古い画像が表示されることを防ぎます。

## ポートフォリオの表示確認

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

`http://127.0.0.1:8765/` で確認できます。[Space](https://spacefs.com/) の配置とスクロールの流れを参考に、既存のプロフィールと作品で画面を構成しています。冒頭は1画面を使い、名前・説明・ボタンのまとまりを上下中央に配置します。高さが足りない画面では内容に合わせて伸ばします。次のセクションは最初の画面の外に置き、スクロールするとウィンドウが現れて拡大します。

スマートフォンでも、PCと同じ右側の配置で6枚の作品画像を表示します。画像幅は画面幅の78%（最大360px）に広げ、縦に重なり合う大きさにしています。文字にかかる左端は透かし、文章とボタンは画像の手前で上下中央に揃えます。動きを止めた場合やJavaScript無効時にも同じ画像を表示します。

ウィンドウが広がった後は、スクロールに合わせて描画用のカーソルがAboutフォルダーへ移動します。フォルダーの選択、濃いグレーのメニュー、Openのハイライトと押下を順に見せ、フォルダーの位置からAboutのウィンドウを開きます。内容を不透明なまま拡大し、タイトルバー・角丸の枠・影を持つウィンドウから、通常のAbout画面へつなぎます。About本文は複製せず、CSSのtransformとclip-pathで表示を変えています。スクロールを止めれば演出も止まり、戻せば逆再生します。自動スクロールは行いません。SHIG [63「画面の変化をアニメーションで表す」](https://www.sociomedia.co.jp/9675)と[64「トランジションは両方向につける」](https://www.sociomedia.co.jp/9711)に沿って、フォルダーと移動先をつないでいます。

AboutとSkillsは独立したセクションです。About・Skills・資格・Notes・Contactには最低1画面分の高さを設け、Aboutの冒頭ではSkillsが同じ画面に入らない配置にしています。内容が多い場合はセクションの高さが伸び、通常のページスクロールで読み進められます。Skillsにはメインメニューとウィンドウのサイドバーからも移動できます。

トップページと記事のメニューは、本文と同じWorkspace、About、Skills、Projects、Internship、Qualifications、Notes、Contactの順です。SHIG [59「ウェイファインディング」](https://www.sociomedia.co.jp/9623)に沿って、メニューからページ内の順番を把握できるようにしています。移動先は変形前のレイアウト位置を基準に計算し、Finderが開く途中でも同じ位置に移動します。ウィンドウの形を更新してから、その中の文字の表示状態を計算します。

演出用のメニューとカーソルは読み上げ・操作の対象から外し、実際にフォルダーを操作すると演出を隠します。Motion off、動きを減らす端末設定、JavaScript無効時には演出を省き、通常のリンクで各セクションへ移動できます。

ウィンドウにはAbout・Projects・Notes・Contactの4フォルダーを表示します。Projectsを開くと、同じウィンドウ内に6作品が並び、左上の戻るボタンでフォルダー一覧へ戻れます。フォルダーや作品を右クリックすると「Open」が現れ、Aboutなどは該当セクションへ、作品はその詳細紹介へ移動します。通常のクリック・タップ・Enterでも開けます。Shift+F10またはメニューキーで操作メニューを開き、Escapeで閉じると元の項目へフォーカスが戻ります。メニューには標準の[Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API/Using)を使い、右ボタンを離したときに閉じないよう表示状態を制御しています。外側のクリックやスクロールでも閉じます。JavaScriptが無効な場合は、Projectsフォルダーから作品セクションへ直接移動します。SHIG [26「名詞→動詞 の操作順序」](https://www.sociomedia.co.jp/9275)と[59「ウェイファインディング」](https://www.sociomedia.co.jp/9623)に沿って、選んだ対象の操作と現在の階層を示しています。

Projectsには、公開中の [sota411.me](https://sota411.me/) の「制作物」を移しています。番号付きの画像がスクロールで重なり、その下にはホバーとキーボードフォーカスで画像が現れる作品一覧があります。大きな画像はWorkspace Window Color Identifier、Discord Translate、LinkZipの3作品です。P&D 軽減率bot、Valorant DB、MAC Address Changerは、その下の一覧に掲載しています。6作品のアンカーは保持し、冒頭のウィンドウから画像または一覧の該当作品へ移動できます。一覧は白背景です。書体はほかのセクションと同じ Google Sans / Noto Sans JP に統一し、本文は16px以上に保っています。画像の重なりにはCSSの `position: sticky` を使い、動きを止めた場合や短い画面では通常の縦並びに戻します。メニューの「Projects」は `#project-details` へ直接移動し、「Workspace」は冒頭のウィンドウへ移動します。「Internship」は `#internship` に対応します。

Discord Translateは、日・韓・英の会話を音声と字幕で翻訳するDiscord Botです。ヒーローには、この作品の字幕表示例とLinkZipの実画面を配置しています。冒頭のウィンドウからは全6作品へ移動できます。紹介用ビジュアルの挨拶は架空の例文で、実際の会話記録や画面キャプチャではありません。

画像上の作品名は、横幅に合わせて文字サイズを調整し、1行で表示します。「P&D」「軽減率」「bot」のように、和文と欧文のまとまりごとに下端を揃えます。欧文の中では単語をまたいでも基準線を変えず、自然な並びを保ちます。CSSの [text-box](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/text-box) で下側の余白を詰め、漢字やg・pが基準線より下に伸びる分を [TextMetrics](https://developer.mozilla.org/en-US/docs/Web/API/TextMetrics/actualBoundingBoxDescent) で測って確保します。字形が画像の外へ欠けないよう、描画用に1pxの余裕を設けています。フォントの読み込み後や画面幅の変更時に再計算します。作品名は見出し全体として読み上げられ、JavaScriptが無効な場合も読めます。text-box未対応のブラウザでは余白を詰めずに表示します。

黒背景の画像・文章の切り替えはインターンシップ欄で使います。qia、hopscotch、CARTA、BASE、SmartHR、朝日信用金庫の6社をスクロールで順に表示し、下部の社名からも選べます。会社ロゴは白い面に元の色・形で表示し、技術ロゴには白い台紙を付けません。qiaの期間と本文は既存の内容を保持しています。追加5社は正式名称と参加プログラムを掲載し、担当内容はキャリア設計の正本、プログラムの説明は公式情報を根拠にしています。詳細は [出典記録](img/companies/SOURCES.md) を参照してください。

その後に資格、記事一覧、黒い Contact パネルが続きます。幅700px以下では冒頭の画像群を隠し、インターンシップ欄のロゴと文章を上下に並べます。文字が大きい場合は本文領域をスクロールして読めます。高さ640px以下の画面では、インターン欄を通常の縦並びにしてページ全体で読み進められます。フォントは Google Sans と Noto Sans JP、背景は白と黒、補助面は薄いグレーです。

インターンシップの社名の上にあるバーは、各社の表示区間をスクロールした割合に合わせて左から白く伸びます。通過した会社は全幅、まだ表示していない会社はグレーで表示し、逆スクロールではバーも戻ります。会社を直接選んだ場合やMotion offでも、現在位置とバーの表示を揃えます。

Aboutのシグは右側の最大520pxの縦長枠に配置し、横長の元画像に含まれる透明な余白をCSSで枠の外へ出しています。線画と彩色は同じ範囲を表示し、元画像は保持しています。見出しとプロフィールは左側にまとめ、スマホでは見出し・シグ・プロフィールの順に並べます。NotesのシグはPCで最大600px、スマホで画面幅を使って最大440pxで表示します。配置はSHIG [85「整然とレイアウトする」](https://www.sociomedia.co.jp/9816)に沿って、本文と絵の領域を分けています。Skills・作品・インターン欄の技術一覧にはロゴを使い、技術名を画像の代替テキストとマウスを重ねたときの説明に残しています。MySQL・Office365・ADB・Cobra・GoReleaserもアイコンで表示し、CI/CDには工程のつながりを表すアイコンを使います。アイコンは必要なものだけをローカルに保存し、新しいライブラリは追加していません。[技術ロゴの出典](img/tech/SOURCES.md)に取得元とライセンスを記録しています。 Skills & toolsは、リポジトリの実装から確認した技術を追加し、Languages、Frameworks & runtimes、Cloud & Infrastructure、Data & ML、Toolsの5分類で表示しています。追加根拠も同じ出典ファイルに記録しています。

Aboutの右側にあった重複する説明文は削除しました。見出しはPCで最大約64px、スマホで32px、プロフィールはPCで22.5px、スマホで20pxに拡大しています。Skillsのアイコン枠はPCで84px、スマホで72pxとし、収まらない場合は折り返します。これらは通常の文字サイズ設定での値で、ブラウザの文字拡大にも追従します。

左上のブランドアイコンは外し、中央のメニューと右側のContactを残しています。本文はPCで18px、スマートフォンで16px、補足文字は14px以上を基準にし、相対単位で指定しています。SHIG [95「文字の拡大に対応する」](https://www.sociomedia.co.jp/9905) に沿って、200%の文字拡大でもインターンの見出し・本文・社名選択が重ならない配置にしています。16pxはこのサイトで採用した基準であり、SHIGの指定値ではありません。

中央のメニューはブラウザ標準の [Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API) を使います。「Motion on」を押すと、ウィンドウの拡大と彩色をその位置で止めます。停止中もインターンシップの選択と各章への移動は使えます。端末が動きの軽減を指定している場合と JavaScript が無効な場合は、6社を通常の縦並びで表示します。線画は無彩色を保ちます。

記事詳細もトップページの `assets/weave/site.css` を読み込み、Google Sans / Noto Sans JP、中央のメニューとContactボタンを共用します。共通の背景は少しグレーを含む白（`#f7f7f5`）、本文は柔らかい黒（`#252528`）です。見出しは大きく、本文は最大760pxの幅で表示し、PCでは右側に目次を置きます。本文・コード・画像・埋め込みはMarkdownの内容をそのまま生成します。記事固有のスタイルと目次の現在位置表示は `_astro/articles-custom.css` と `articles-custom.js` に置いています。SHIG [6「一貫性」](https://www.sociomedia.co.jp/9055)に沿って画面間の見た目と操作を揃え、[95「文字の拡大に対応する」](https://www.sociomedia.co.jp/9905)に沿って相対単位で文字を指定しています。

記事のインラインコードは赤文字で表示します。コードブロックの「コピー」は、ラベルを含めずコード本文だけを改行・インデントごとコピーします。ブラウザ標準の [Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText) を使い、成功・失敗を同じボタンに表示します。HTTPSまたはlocalhostで動作し、JavaScript無効時はボタンを隠します。コードが横に長くても、コピー操作はスクロール領域の外に残ります。

記事は初めに3件を表示し、ボタンで全件の表示と折り畳みを切り替えます。JavaScript が無効でも全件を閲覧できます。作品のリンク先、プロフィールの事実、記事の生成用領域は引き継いでいます。

Contactの見出しには、[ObsidianUIのText Fill Animation](https://www.obsidianui.dev/docs/text-fill-animation)を参考にした動きを取り入れています。スクロールに合わせて文字が一文字ずつグレーから青を通り、白へ変わります。逆スクロールすると元の色へ戻ります。文字の分割にはブラウザ標準のIntl.Segmenterを使い、見出しは読み上げ時に一続きの単語として伝えます。フォントや文字サイズは引き継いでいます。

Aboutの見出しは上の行から順に現れ、Notesの見出しと記事の文字も画面に入る位置で少しずつ表示します。ページ末尾ではフッターが本文の奥から現れ、逆スクロールで元の位置へ戻ります。これらの動きは既存のスクロール処理とCSSで実装しています。「Motion off」、端末の動きの軽減設定、JavaScript無効時には文字が通常色で表示され、キーボードで選んだ記事やフッターのリンクもすぐに表示します。

レイアウトと動きは、このサイトの HTML・CSS・JavaScript で実装しています。画像には既存の作品素材と線画を使い、新しい実行時依存は追加していません。彩色は SVG のマスク、画面の変形は CSS transform を使い、スクロールの更新を requestAnimationFrame にまとめています。

Playwright CLI を使える環境では、プレビューを起動した後に操作と表示を確認できます。

```bash
playwright-cli -s=weave open http://127.0.0.1:8765
playwright-cli -s=weave run-code --filename=site-test/weave-finder-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-finder-scene-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-menu-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-internship-progress-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-section-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-readability-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-projects-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-article-check.js
playwright-cli -s=weave run-code --filename=site-test/article-copy-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-title-fit-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-visual-info-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-browser-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-design-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-scroll-check.js
playwright-cli -s=weave run-code --filename=site-test/weave-text-footer-check.js
playwright-cli -s=weave close
```

メニューからProjects・Internshipへの移動、作品と企業のキーボード操作、記事の展開、動きの停止、逆スクロール、動きの軽減、JavaScript 無効時の閲覧を検査します。表示検証では冒頭とウィンドウの位置・大きさ、幅320〜1536pxでの横はみ出し、6社のロゴ読み込み、短い画面でのロゴと文章領域の収まりを確認します。画面画像は `output/playwright/space-local/` と `output/playwright/internship/` に保存します。実機でのタッチ操作は別途確認が必要です。

テキストとフッターの検証では、文字ごとの色の変化、見出しの読み上げ名、逆スクロール、キーボード操作、動きの停止を確認し、PC・スマートフォン幅での画面画像を `output/playwright/text-footer/` に保存します。フッターは [OsmoのFooter Parallax Effect](https://www.osmo.supply/collection) を参考にしています。冒頭の中央揃えと次のセクションが見えないことは、`weave-scroll-check.js`で幅320〜2048pxと横長の画面を確認します。

SHIGの[85「整然とレイアウトする」](https://www.sociomedia.co.jp/9816)を冒頭の中央揃えに、[64](https://www.sociomedia.co.jp/9711)を逆スクロールで元に戻る動きに、[33](https://www.sociomedia.co.jp/9323)と[94](https://www.sociomedia.co.jp/9894)を移動先と企業名が分かるナビゲーションに反映しています。

Cloudflare Worker の開発と deploy は次の npm script を使います。

```bash
npm run capture:dev
npm run capture:deploy
```

## アニメーションの参考ギャラリー

上記のローカルサーバーを起動すると、`http://127.0.0.1:8765/motion-gallery/` で参考候補を見比べられます。初めに実サイト12件を表示し、「画像が主役」「文字と余白」「遊び心」で絞り込めます。「前回の候補」ではコンポーネント26件に切り替わります。セクション別の絞り込みと名前の検索も使えます。

実サイトは次の各4件です。分類と使いどころは、このポートフォリオに合わせた提案です。

| 方向 | 候補 |
| --- | --- |
| 画像が主役 | Pell Mell、Chems.Studio、Kononenko、House of Yellow |
| 文字と余白 | Exat、Corentin Bernadou、MERSI、Ravi Klaassens |
| 遊び心 | Goodgrowth、PX PUSH、Maxima Therapy、Yestalgia |

実サイトのカードには、制作チームがCodropsで公開した紹介動画と、その動画から切り出した画像を使っています。各カードに「見るところ」、実サイトの元URL、制作チームの解説へのリンクを付けました。ギャラリーでは動画を比較し、実際の操作は元サイトで試せます。

前回のコンポーネント26件は [Osmo](https://www.osmo.supply/collection)、[Codrops](https://tympanus.net/codrops/hub/)、[SmoothUI](https://smoothui.dev/docs/components)、[Magic UI](https://magicui.design/docs/components)、[React Bits](https://reactbits.dev/get-started/index)、[Motion Primitives](https://motion-primitives.com/docs)、[Aceternity UI](https://ui.aceternity.com/components) から選びました。全38件の候補、出典、プレビューURL、分類、使いどころは `motion-gallery/catalog.json` にまとめています。

前回の候補のうち14件は公式のプレビュー動画です。マウスを重ねると再生し、カードを押すと再生・停止できる大きな動画を開きます。残り12件には公式デモの画面画像を使い、押すと公式デモまたは公式ページを埋め込み表示します。動きの軽減設定がある場合は動画を自動再生しません。閉じると動画・埋め込みを取り除き、元のカードにフォーカスを戻します。

公式メディアと埋め込みにはインターネット接続が必要です。動画や画像の読み込み失敗は画面に表示し、埋め込みが表示できない場合も元URLから開けます。ローカルの画像は2026年9月20日に画面の撮影または動画からの切り出しで作成したもので、以降の提供元の変更は反映しません。コードや素材の利用条件は各提供元で確認してください。Osmoの実装コードは有料会員向けです。

ギャラリーは標準の HTML、CSS、JavaScript、`video`、`dialog` で構成し、実行時依存を追加していません。表示には JavaScript が必要です。ブラウザの操作確認は次のコマンドで実行できます。

```bash
playwright-cli -s=motion-gallery open http://127.0.0.1:8765/motion-gallery/
playwright-cli -s=motion-gallery run-code --filename=site-test/motion-gallery-check.js
playwright-cli -s=motion-gallery close
```

3方向の絞り込み、前回の候補への切り替え、検索、セクション・コレクションの絞り込み、該当なしの表示、キーボードでの開閉、フォーカス復帰、動きの軽減、幅320〜1440pxでの横はみ出しを検証します。初回実装時には26件の画像読み込み、14件の動画のデコード、12件の埋め込み先の表示もローカルのブラウザで確認しました。実サイト追加時には12件の元サイトへのアクセス、画像と紹介動画の読み込み、4つの画面幅での表示を確認しています。実機でのタッチ操作は未検証です。画面画像は `output/playwright/motion-gallery/` と `output/playwright/motion-sites/` に保存します。

SHIG の [33](https://www.sociomedia.co.jp/9323) を3方向・セクション名での分類に、[85](https://www.sociomedia.co.jp/9816) をプレビューと情報の整列に、[94](https://www.sociomedia.co.jp/9894) を操作対象のラベル付けに反映しています。

## キャリア観ロジックツリー（`/mycareer/`）

`mycareer/index.html`、`mycareer.css`、`mycareer.js`、`mycareer-data.js` で構成する、左→右のロジックツリー形式で閲覧・編集できる整理ページです。外部CDNや外部JSライブラリは使わず、ポートフォリオと共通の紙面背景（`#f7f7f5`）・書体に単一のインクブルーアクセントと統一SVGアイコンを合わせています。PCでは水平ツリー＋角丸直交接続線、1024px未満では縦方向の樹形インデントへ切り替わり、実寸のまま縦スクロールで閲覧できます。

初期状態（「要点のみ」）ではルートと7つの大枝（原動力・やりがい、強み・再現できる力、仕事の流儀・スタンス、キャリアの方向性、環境・企業選びの軸、現在地の課題と検証テーマ、1on1で相談したい問い）を開き、第2階層の21見出しまでを一望できます。7つの大枝・8つの中枝・35の末端カードからなるピラミッド構造（全51ノード）に整理し、1つの主張と根拠・原体験は「見出し＝主張、展開本文＝根拠」のカードへまとめています。PCでは枝ノード同士・本文カード同士それぞれで横幅を揃え、第1階層は強調見出しで階層差を示しています。子枝へ開くノードは右向きシェブロン（展開時は下向き90度回転）、本文を開く末端カードは下向きシェブロンと異なる配色・枠線で展開方向を区別し、本文も子も持たない静的ノードとも視覚的に分けています。ヘッダーの「要点のみ」「すべて開く」「すべてたたむ」で一括操作でき、公開先では閲覧専用（開閉・検索・コピーのみ利用可）として表示されます。`localhost` / `127.0.0.1` などのローカル環境（`?readonly=1` 指定時は閲覧専用の確認可）では編集モードが有効になり、PCでは追加・編集アイコンをホバー・フォーカス時にカード右上の浮き出しバーへ出して通常時の見出し幅を最大限に保っています（コピーボタンは常時表示）。編集モードでは各ノードから見出し・本文・引用の編集、子ブランチの追加、兄弟間の並べ替え・削除ができ、編集内容はブラウザの `localStorage` に自動保存するほか、画面下部の通知バーまたは `Ctrl+Z` / `Cmd+Z` で直前の変更を取り消せます。検索時の前後移動、矢印キーによるツリー移動と `Home` によるルート帰還、`rem`/`em` による200%文字拡大にも対応し、ローカル時のヘッダー「データ」からは `mycareer-data.js` や JSON の書き出し・読み込み・初期データへの復元を行えます。`<meta name="robots" content="noindex, nofollow">` を設定し、トップページからはリンクしていません。

SHIG の [20](https://www.sociomedia.co.jp/9200)・[85](https://www.sociomedia.co.jp/9816) を閲覧時の見出し幅確保と整列に、[38](https://www.sociomedia.co.jp/9398) を変更履歴の Undo に、[59](https://www.sociomedia.co.jp/9623) を検索ヒット位置の前後移動に、[72](https://www.sociomedia.co.jp/9758) を確認ボタンの左右配置（キャンセル左・実行右）と具体的動詞ラベルに、[78](https://www.sociomedia.co.jp/9786) を36px以上のタッチ領域に、[80](https://www.sociomedia.co.jp/9796) を矢印キーによる階層移動に、[95](https://www.sociomedia.co.jp/9905) を200%文字拡大対応に反映しています。

上記のローカルサーバーを起動すると、`http://127.0.0.1:8765/mycareer/` で確認できます。ブラウザの操作・接続線・全階層開閉・編集保存・表示幅の検証は次のコマンドで実行できます。

```bash
playwright-cli -s=mycareer open http://127.0.0.1:8765/mycareer/
playwright-cli -s=mycareer run-code --filename=site-test/mycareer-check.js
playwright-cli -s=mycareer close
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
