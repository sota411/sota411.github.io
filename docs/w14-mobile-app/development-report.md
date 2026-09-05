# Capture Mobile 開発ドキュメント

モバイルアプリ開発 最終課題  
作成日: 2026年9月1日

## Capture Mobileは、思いつきとURLをAndroidから個人Vaultへ残せるようにした

Capture Mobileは、capture.sota411.meで運用していた個人用PWAをAndroidアプリへ移植したものである。PWAは、ブラウザーからインストールできるWebアプリである。もっとも利用頻度の高い入力画面は、Android向けUIツールキットのJetpack Composeで作り直した。Androidの共有メニューから送られた文章やURLも受け取れる。質問、Memo、回答、学習の4画面は、アプリ内でWebページを表示するWebViewで再利用し、計5画面をネイティブの下部ナビゲーションから移動できるようにした。

保存処理は従来のCloudflare Workerを正本とした。Cloudflare Accessで本人を認証し、Workerが入力を検証してprivate GitHub repositoryへMarkdownを書き込む。GitHub tokenや署名用nonceはAPKに含めていない。

### 課題要件への対応状況

| 課題の観点 | 対応内容 | 確認状況 |
|---|---|---|
| 自作Androidアプリ | KotlinとJetpack ComposeでAndroidプロジェクトを新規作成 | API 36エミュレータへインストール済み |
| アイデア・開発動機 | 過去の本人発言まで遡り、AndroidとPCから個人Vaultへ送りたかった目的を整理 | 本書の企画書に記載 |
| 完成度・機能数 | ネイティブ入力、共有受信、保存先判定、下書き保護、5画面ナビ、Access認証を実装 | 自動テストとAPI 36エミュレータで確認 |
| UI・見た目 | PWAの白・黒・グレーを引き継ぎ、主要操作を48dp以上にした | UI計装テスト4件が成功 |
| 開発ドキュメント | 企画書、実装・予定機能を含む仕様書、開発レポートを本書へ統合 | DOCXとPDFへ変換して提出 |
| 3〜5分のデモ | 企画、要求、外部設計、主要機能、3役レビュー、検証結果を説明 | ずんだもん音声、字幕、約1.5倍速で制作 |

出典: 授業資料「w14-モバイルアプリ開発.pdf」6〜11、75ページ。

### 提出課題で報告する4項目

1. アプリのタイトルは「Capture Mobile」である。企画の概要は、スマートフォンで入力したメモと、別のアプリから共有したURLを、自分のObsidian Vaultへ安全に保存するAndroidアプリである。
2. エレベーターピッチは、「移動中の思いつきや、別のアプリで見つけたURLを手で整理する前に、Androidの共有メニューまたは入力画面から、自分のVaultへ安全に残せるアプリ」である。
3. 機能要求一覧は、機能ID、機能項目、MoSCoW分析の3列でGoogleスプレッドシートにまとめた。共有URLは https://docs.google.com/spreadsheets/d/1-gEkuPzLICcnNTmB3qhDyF3n_GHjZiV9amQD7M9rkhI/edit?usp=drivesdk である。
4. Figmaの外部設計共有URLは `{{FIGMA_URL}}` である。外部設計はUI・情報設計者、Androidプロダクトエンジニア、アクセシビリティ担当兼授業評価者の3役でレビューし、使用したプロンプトとAIの最終出力を同じ提出用DOCX/PDFの付録へ掲載した。

## 企画書: 保存先を考える前に、スマホから一度残せる状態を作りたかった

### 開発のきっかけは、自分のメモとURLを同じVaultへ送りたかったことだった

私は、スマートフォンで思いついたことを個人用ノート群であるObsidian Vaultの03_journalへ、URLを中心とした知識を04_knowledgeへ保存したいと考えていた。過去のセッションでも、「メモまたはURLを送るとローカルPCへ自動格納したい」「別のPCでも同期したい」「PCはArch Linux、スマートフォンはAndroidを使っている」と要望していた。当初はLINE BotやGASも候補だったが、欲しかったものはLINEそのものではない。AndroidとArch LinuxのPCから同じ入口へ送り、private GitHub repositoryを介して複数PCへ同期できることである。

自分以外から投稿されないように、capture.sota411.meをCloudflare Accessで保護するPWAとして用意した。今回の課題では、そのWebサービスを単にWebViewへ包むのではなく、入力とAndroid共有をネイティブ機能として移植した。スマートフォンで見つけた記事を共有メニューから取り込み、URLがあればknowledge、なければjournalへ送れるようにすることで、自分が最初に求めていた利用場面へ近づけた。

### 目標は、入力を失わず、数操作で保存結果まで確認できることである

主な利用者は自分自身である。ブラウザー、SNS、動画アプリで見つけたURLや、移動中に思いついた短いメモを保存する。次の4点を完成条件に置いた。

1. Androidの共有メニューから文章とURLを受け取れる。
2. URLの有無で03_journal/inboxと04_knowledge/inboxを自動判定でき、手動指定もできる。
3. 通信や認証に失敗しても入力を消さず、再試行方法を表示する。
4. 既存の質問、Memo、回答、学習画面へ、同じログイン状態のまま移動できる。

個人Vaultの閲覧・編集機能をすべてネイティブで複製することは対象外とした。今回の中心は、スマホから情報を取り込む入口である。既存PWAの4画面はWebViewで再利用し、保存規則やprivate GitHub連携もWorker側に一本化した。

## 仕様書: ネイティブ入力と既存Web機能を一つのアプリにまとめた

### 保存処理は既存Workerへ集約し、APKに秘密情報を置かない

![Capture Mobileの安全な保存経路](diagrams/capture-mobile-architecture.png)

Androidアプリは、capture.sota411.me/share?embed=1を単一のWebViewで読み込む。ページが同一オリジンであることをAndroidX WebKitが確認した場合だけ、CaptureAndroidというメッセージ窓口を注入する。Compose画面から受けた保存要求は、この窓口を通って既存のPOST /api/captureへ送られる。その際、Webページ内の一度だけ使うroute nonceとAccess Cookieを付ける。

Workerは入力検証、保存先の決定、Markdown生成、private GitHubへの書き込みを担当する。Android側はGitHub tokenを知らない。route nonceもWebページからAndroidへ返さず、署名済みCookieとの照合をWeb側で完結させる。この分離により、PWAとAndroidで保存規則を二重実装せずに済んだ。

図の詳細度はbalancedで、実装上の主要7要素へ圧縮した。Service Worker、URLタイトル取得、Markdown整形などのWorker内部処理は、保存境界を読み取るための図から省いている。

### 実装した機能

| 機能 | Androidでの振る舞い | 実装状態 |
|---|---|---|
| Capture入力 | Memoを常時表示し、TitleとURLは「詳細（任意）」から開く | 実装済み |
| 保存先 | 自動、journal、knowledgeの3択。自動ではURL欄または本文内URLを検出 | 実装済み |
| Android共有 | ACTION_SENDのtext/plainを受信し、タイトル、本文、最初のHTTP(S) URLへ分解 | 実装済み |
| 下書き保護 | 入力中の共有は置換前に確認する。保存中の下書きは端末内へ同期保存し、プロセス終了後も自動再送せず確認を促す | 実装済み |
| 保存結果 | 保存中、成功パス、APIエラー、認証切れを保存ボタン付近に表示 | 実装済み |
| Access認証 | WebView内でOne-time PINログインを行い、同じCookieを5画面で共有 | 実装済み |
| 5画面ナビ | Capture、質問、Memo、回答、学習をネイティブの下部ナビで切り替える | 実装済み |
| 埋め込み表示 | embed=1時だけPWA側の重複ナビとインストール診断を隠す | 実装済み |
| 外部リンク | 同一ホストとAccessログインだけをWebView内で開き、外部HTTPSはブラウザーへ渡す | 実装済み |
| 非対応・障害状態 | bridge非対応、通信エラー、WebView停止を区別し、再試行またはブラウザー導線を出す | 実装済み |

### AndroidとWebページのメッセージ形式

Androidからは、version、message type、request ID、title、text、URL、targetだけをJSONで送る。Webページは形式と文字数を検証してから既存APIを呼ぶ。応答は同じrequest IDを持つcapture.result、または再認証を求めるauth.requiredである。Androidは送信中のrequest IDと一致しない結果を無視する。

この境界にはaddJavascriptInterfaceを使っていない。AndroidX WebKitのaddWebMessageListenerを使い、メインフレームか、送信元がhttps://capture.sota411.meか、文字列メッセージかを確認する。外部ページへAndroidオブジェクトを公開しないためである。

### 入力と保存先の規則

- 本文またはURLのどちらかが空でなければ保存できる。タイトルだけでは保存できない。
- 自動を選んだ場合、URL欄が空でも本文にhttp://またはhttps://が含まれればknowledgeへ送る。
- journalまたはknowledgeを明示した場合は、その選択を優先する。
- 失敗時はtitle、text、URL、targetを保持する。成功時だけ下書きを消す。
- 保存開始前に下書きをアプリ専用領域へ同期保存する。結果が不明なままアプリが終了した場合は自動再送せず、Memo画面で重複がないことを確認するよう表示する。
- 保存結果にsource: androidが含まれない場合は成功扱いのまま警告を出し、経路判定の異常を隠さない。

<!-- pagebreak -->

### WebViewの制約

JavaScriptとDOM Storageは既存画面のために有効にした。一方で、file access、content access、mixed content、third-party Cookie、複数ウィンドウは無効にしている。デバッグ用のWebView inspectionはdebug buildだけで有効になる。HTTPやjavascript:などの非HTTPS遷移はブロックする。

### 今回は実装しなかった機能

ネイティブのオフライン送信キュー、バックグラウンド同期、ネイティブ通知、4画面の完全なCompose化、Play Store配布、release signingは今回の範囲に含めていない。まず個人用アプリとして、API 36エミュレータで共有から保存までを成立させることを優先した。実機固有の共有元アプリ、キーボード、Cookie保持は別途確認する必要がある。

今後は、実機で共有元アプリを増やして検証した後、通信が戻ったときに明示的に再送できるオフライン下書きを検討する。自動再送は重複保存の危険があるため、保存API側の冪等性を先に設計する。

## UI設計: 入力を主役にし、詳細とエラーを必要な場所へ置いた

色は既存PWAの#F7F7F5、#151515、#767676を引き継ぎ、成功だけ#3F7A54を使った。画面を開くとMemo欄へすぐ入力でき、TitleとURLは任意項目として折りたたんでいる。保存先の予測結果を送信前に表示し、保存ボタンは入力とbridgeの準備が揃うまで無効にした。

| SHIG原則 | 実装への反映 |
|---|---|
| 15. エラーを回避する | 空入力とbridge未接続では保存ボタンを無効にした |
| 38. ユーザーが入力したものはユーザーのもの | 保存失敗で下書きを消さず、共有による置換前にも確認する |
| 55. エラー表示は建設的にする | 「通信を確認して再試行」など、次に取れる操作を添えた |
| 66. 操作の近くでフィードバックする | 保存中、成功、失敗を保存ボタンの直前へ表示した |
| 78. タッチ操作する要素は7mm以上 | 保存、消去、保存先チップを48〜52dpにした |
| 82. モバイルでは包括的より階層的に | TitleとURLを「詳細（任意）」へまとめ、最初の画面を短くした |

出典: ソシオメディア「ヒューマンインターフェース ガイドライン」各原則（https://www.sociomedia.co.jp/9535、https://www.sociomedia.co.jp/9729、https://www.sociomedia.co.jp/9786 ほか）。

## 補足証拠: 3〜5分のデモに収まらない実装も画面と説明で示す

主動画は、開発動機、ネイティブ保存、Android共有、5画面ナビゲーション、設計判断に絞った。時間内に操作しない機能は、次の画面と表で補足する。

![左から空の入力画面、Android共有でURLを取り込んだ画面、knowledgeへの本番保存結果](evidence/capture-results.png)

左の画面では、自動、journal、knowledgeの3つから保存先を選べる。中央ではAndroid共有からタイトルとURLを分解し、自動判定がknowledgeへ変わった。右では本番の保存パスと`source: android`まで確認できる。

![入力保護と5画面ナビゲーションの補足画面](evidence/mobile-feature-evidence.png)

| デモ未収録の機能 | 操作と結果 | 確認方法 |
|---|---|---|
| 保存先の手動指定 | journalまたはknowledgeを選ぶと、自動判定より手動指定を優先する | 補足画面とAndroid単体テスト |
| 共有による置換確認 | 入力済みの下書きがある場合は確認を出し、利用者が承認するまで置き換えない | 補足画面とUI計装テスト |
| 保存中の下書き保全 | 送信前にアプリ専用領域へ同期保存し、結果不明で再起動した場合は自動再送しない | 端末永続化の計装テスト |
| 外部リンク制御 | capture.sota411.meとAccessログインだけをWebView内で開き、外部HTTPSはブラウザーへ渡す | URL遷移の単体テスト |
| 非対応・障害状態 | bridge非対応、通信エラー、WebView停止を別の状態として扱い、再試行とブラウザー導線を表示する | 状態別実装とAndroid lint・単体テスト |
| 既存4画面 | 質問、Memo、回答、学習を同じAccess Cookieのまま切り替える | 補足画面とAPI 36エミュレータ |

## 開発レポート: 難しかったのは、ネイティブ化より認証境界を保つことだった

### ComposeとWorker再利用を組み合わせた

候補は、PWAをそのまま表示するTWAまたはWebView、Capacitor、全画面のCompose移植、Compose入力と既存Web画面の併用の4案だった。TWAだけではAndroid共有を受けた後の下書き制御を課題作品として示しにくい。Capacitorは既存フロントエンドがbundleとして分離されておらず、capacitor://localhostから現APIへ直接送るとOriginとAccessの契約にも合わない。全画面のCompose移植は質問、分析、SRS学習まで複製するため、今回の期間には大きすぎた。

そこで、利用価値の中心であるCaptureだけをComposeで作り、4画面は単一WebViewで再利用した。保存処理、Access、private GitHub連携はWorkerに残した。この構成なら、Androidらしい共有入口と既存機能の両方を示しながら、秘密情報を端末へ移さずに済む。

依存関係はAndroidの公式機能と既存の保存境界を優先した。Compose、Navigation、Lifecycle、AndroidX WebKit、Kotlinx Serializationを採用し、新しいネットワーククライアントや認証SDKは追加していない。ローカルSDKがAndroid 36.1までだったため、compile SDK 37を必要とする最新版一式は採らず、36.1でAAR metadata検査を通る安定版へ揃えた。

### 外から確認できる境界を先にテストした

実装はRed-Green-Refactorで進めた。共有受信、下書き保護、保存結果、URL遷移、AndroidとWebのメッセージ、Compose画面を、それぞれ外部から観測できる境界でテストした。未実装による失敗を確認してから、必要なクラスと画面を追加した。

2026年9月1日時点の自動確認は次のとおりである。

| 確認 | 結果 |
|---|---|
| Worker境界テスト | 122件成功 |
| Android単体テスト | 22件成功 |
| Android計装テスト | API 36エミュレータで5件成功（UI 4件、端末永続化1件） |
| Android lint | エラー0件 |
| debug APK | assembleDebug成功、エミュレータへインストール成功 |
| JavaScript構文 | node --check成功 |
| 差分検査 | git diff --check成功 |

単体テストや擬似DOMテストだけでは、本番Accessやprivate GitHubへの書き込み成功を証明できない。そのため、API 36エミュレータでAccessへログインし、ネイティブ入力のメモとAndroid共有のURLを本番へ保存した。メモは`03_journal/inbox/2026/09/2026-09-01_メモ_capture-mobile-demo-memo-2026-09_29a93d.md`、URLは`04_knowledge/inbox/2026/09/2026-09-01_記事_jetpack-compose-ui-app-developme_8ea7b5.md`へ保存され、どちらも応答の`source: android`を確認した。

### 試行錯誤から、信頼境界を小さく保つ重要性を学んだ

最初はAndroidからWorker APIへ直接HTTPリクエストを送る案を考えた。しかし既存APIは、正しいOrigin、Access JWT、独自ヘッダー、署名済みCookieとroute nonceをまとめて確認している。直接呼び出すために例外を増やすと、PWAで守っていた境界を弱めてしまう。

Webページを保存処理の仲介役として残し、Androidとはオリジン制限付きメッセージだけでつなぐことで、この問題を解いた。見た目はComposeだが、認証とnonceはWeb側に閉じたままである。新しい専用APIを足すより、既存の安全な経路へAndroidを接続するほうが実装量も運用箇所も少なかった。

もう一つの学びは、失敗時の扱いも機能の一部だということである。保存ボタンを押した直後に下書きを消すと、認証切れや通信失敗で入力を失う。成功応答を受けるまで下書きを保持し、共有内容で置き換えるときも確認を挟んだ。さらに、送信直後にAndroidプロセスが終了すると保存成否を断定できないため、下書きは残すが自動再送はしない設計にした。重複保存を避けるには、単に再試行するより「結果が不明」という状態を明示する必要があると分かった。

5画面の確認では、同じWebViewを画面ごとのComposeホストへ付け替えると、Webページ内部では描画済みでもAndroid側が白く残る現象が見つかった。再現テストを追加したうえで、WebViewのホストを1つに固定し、下部ナビゲーションではURLだけを切り替える構成へ修正した。画面遷移後もホストが変わらないことを計装テストで確認している。

### 開発期間と記録上の限界

少なくとも2026年6月15日の本人発言には、メモとURLの自動格納、複数PCでの同期、AndroidとArch Linuxからの利用という目的が残っている。その目的をPWAで実現した後、Android移植を8月31日に実施した。ただし、各日の能動的な作業時間を連続して計測した記録はない。そのため、本書では期間を開発時間へ換算せず、授業資料にある「最低10時間」という目安を満たしたとは断定していない。提出時には、自分の授業内作業と各セッションの実作業記録を照合する。

## 3役レビューでは、通常系を確認できた一方、境界状態の証拠不足が残った

外部設計は、UI・情報設計者、Androidプロダクトエンジニア、アクセシビリティ担当兼授業評価者の3役へ、同じコード行、画面観測、テスト結果、未検証事項を渡してレビューした。各役は独立分析、相互批判、最終見解の3段階で検討した。全段階で3役とも成功し、再試行と失敗は0件だった。

| 役割 | 最終判断 | 主な根拠 |
|---|---|---|
| UI・情報設計者 | 条件付き提出可 | 通常の入力・保存フローは明確だが、重要状態の画面と回復試験が不足 |
| Androidプロダクトエンジニア | 提出前修正が必要 | 認証復帰、TalkBack、保存中・失敗・認証切れの外部証拠が不足 |
| アクセシビリティ担当兼授業評価者 | 条件付き提出可 | 通常系と基本回復は支持されるが、支援技術と端末条件の実証が必要 |

3役とも、通常の入力、保存先判定、失敗時の下書き保持、共有前の置き換え確認、48dp以上の主要操作、5画面ナビは肯定した。共通して残った条件は、認証切れから保存へ戻る連続経路、TalkBackによる非同期状態通知、保存中・失敗・認証切れの状態別画面、IME・小画面・横画面、複数共有元の確認である。

統合判断は「条件付き提出可」とした。未検証事項を、発生が確認された不具合と同一視しない。Figmaには重要状態と次操作を明示し、実機試験で失敗した箇所だけを修正する。実際に使用したプロンプトと、事実・推論・未検証事項、確信度、反証条件を含む各役の最終出力は、付録「Capture Mobile 3役による外部設計レビュー」に原文で収録した。

## デモでは、共有、保存、5画面、失敗時の保護を見せる

3〜5分の動画では、次の順で主要機能を示す。

1. 制作者本人の開発動機、タイトル、企画概要、エレベーターピッチを示す。
2. Googleスプレッドシートの機能要求一覧とMoSCoW分析を示す。
3. 既存PWA、Compose、WebView、Workerを組み合わせた構成を説明する。
4. Capture画面で短いメモを入力し、自動判定がjournalになることを確認して保存する。
5. Android共有インテントでURLを取り込み、knowledgeへ変わることと下書き保護を示す。
6. 質問、Memo、回答、学習の4画面へ下部ナビから移動する。
7. Figmaの外部設計と共有URLを示す。
8. 3つのAI役割によるレビュー結果と、テスト件数を示す。
9. Android移植で実現した利用場面と、今後の検証をまとめる。

動画に収まらない細部は、本書の補足画面と機能表で示す。音声にはVOICEVOXのずんだもんを使用し、動画末尾に「VOICEVOX:ずんだもん」と表記する。音声と映像は約1.5倍速にし、最終尺が3〜5分に入ることを機械的に検査する。

## Captureをモバイルへ移したことで、当初の利用場面までつながった

PWAでもスマホから入力できたが、Android共有とネイティブ下書き保護を加えたことで、別アプリで見つけた情報を残すまでの手順が短くなった。既存PWAを全面的に作り直さず、Composeにする価値が高い入口だけを移植した点が今回の設計の中心である。これにより、当初求めていた「AndroidとPCから同じ入口へ送り、個人Vaultへ同期する」利用場面まで一つにつながった。

## 参考資料

- 授業資料「w14-モバイルアプリ開発.pdf」6〜11、75ページ
- 過去セッション 2026年6月15日の本人発言（メモ・URLの自動格納、複数PC同期、AndroidとArch Linuxの利用）
- Android Developers, Send simple data to other apps: https://developer.android.com/training/sharing/send
- Android Developers, WebView – Native bridges: https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges
- AndroidX WebViewCompat API reference: https://developer.android.com/reference/androidx/webkit/WebViewCompat
- Cloudflare Workers Best Practices: https://developers.cloudflare.com/workers/best-practices/workers-best-practices/
- ソシオメディア, ヒューマンインターフェース ガイドライン: https://www.sociomedia.co.jp/category/shig
