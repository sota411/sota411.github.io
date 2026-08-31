# Capture Mobile

`capture.sota411.me`のCapture入口をAndroidへ移植した個人用アプリである。入力画面と共有受信はJetpack Composeで実装し、質問、Memo、回答、学習は同一のWebViewセッションで既存画面を再利用する。

## 主な機能

- メモ、任意タイトル、URLの入力
- URL有無による`journal` / `knowledge`の自動判定と手動指定
- Androidの`ACTION_SEND`（`text/plain`）受信
- 入力中に共有を受けた場合の置換確認
- 保存成功まで下書きを保持し、結果不明時に自動再送しない状態管理
- Cloudflare Accessログインと5画面ナビゲーション
- 同一オリジンに限定したAndroidX WebKitメッセージ境界

保存処理、Vaultのパス規則、GitHubへの書き込みは既存Cloudflare Workerを正本とする。GitHub token、Accessの資格情報、route nonceはAPKへ格納しない。

## 必要な環境

- JDK 17
- Android SDK Platform 36.1
- Android EmulatorまたはAPI 24以上のAndroid端末
- `capture.sota411.me`へログインできるCloudflare Accessアカウント

## 確認コマンド

```bash
./gradlew lintDebug testDebugUnitTest compileDebugAndroidTestKotlin assembleDebug
./gradlew installDebug connectedDebugAndroidTest
```

`connectedDebugAndroidTest`は実行後にテスト対象アプリを削除するため、本番Accessへログインする手動E2Eより前に実行する。

生成されるdebug APK:

```text
app/build/outputs/apk/debug/app-debug.apk
```

## 構成

- `CaptureScreen.kt`: Compose入力画面と利用者向け状態表示
- `CaptureViewModel.kt`: 下書き、共有受信、保存要求の状態管理
- `CaptureWebSession.kt`: WebView、Access、Android↔Webメッセージ境界
- `PendingSubmissionStore.kt`: 保存中の下書きをアプリ専用領域へ同期保存
- `SharePayloadParser.kt`: Android共有文字列の分解
- `WebNavigationPolicy.kt`: WebView内外の遷移判定
- `BridgeMessageCodec.kt`: version付きJSONメッセージの変換

## 今回の範囲外

release signing、Play Store配布、ネイティブのオフライン送信キュー、バックグラウンド同期、4つのWeb画面の完全なCompose化は含めていない。
