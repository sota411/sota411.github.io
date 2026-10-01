# 消えた受信記録

`https://ctf.sota411.me/` に公開する、初学者向けの1問のCTFです。HTMLコメントを手掛かりに受信記録を見つけ、Base64を読んでフラグを送信します。最後のヒントには記録へのリンクと文字列を読む道具があり、スマートフォンでも解けます。

配信対象は `public/` だけです。HTML・CSS・JavaScriptをCloudflare Workers Static Assetsで配信し、Custom Domainを接続します。サーバーの処理、アカウント、得点の保存はありません。回答のSHA-256照合は学習用で、利用者による表示の変更を防ぐものではありません。

## 開発と公開

リポジトリの既存スクリプトと同じWranglerのバージョンを使います。

```sh
npx --yes wrangler@4.100.0 dev --config ctf-site/wrangler.toml --port 8788
npx --yes wrangler@4.100.0 deploy --config ctf-site/wrangler.toml --dry-run
npx --yes wrangler@4.100.0 deploy --config ctf-site/wrangler.toml
```

公開前に対象アカウント、`sota411.me` のゾーン、同名のWorkerとCustom Domain、DNSレコードを確認します。既存設定がある場合は対象を特定し、他のサービスを上書きしません。公開後はHTTPSでのページと記録の配信、ブラウザーでの回答操作を確認します。更新を戻すときは対象Workerの直前のversionへロールバックします。

2026年10月1日にWorker `sota411-ctf` を公開しました。Version IDは `d4dd069c-62e6-4fc4-b0fd-6f7ce6d91abc` です。公開URLの4ファイルはcurlで200を返し、ローカルファイルとのSHA-256一致、存在しないURLの404、公開URLでの回答・ヒント・解説の操作を確認しました。

Python urllibの既定クライアントでは403とCloudflareのエラー1010が返りました。[エラー1010の公式説明](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/)によると、クライアントの特徴によるアクセス拒否です。ブラウザーとcurlでは到達できており、HTTP検証にはcurlを使いました。

## 検証

Browser skillで作成した `tab` に対して、次のチェックを実行できます。

```js
const { checkChallenge, checkLayout } = await import('/home/sota411/Documents/project/2024/sota411.github.io/ctf-site/test/browser-check.mjs');
await checkChallenge(tab, 'http://127.0.0.1:8788/');
// BrowserのCDP機能で実際の表示条件を設定した後に実行します。
await checkLayout(tab, 320, 32);
```

空欄、不正解、Enterでの送信、3段階のヒント、Base64の不正入力と読取、記録へのリンク、正解後の解説、再回答を検証します。画面は320px・390px・PC幅と200%の文字拡大で、横にはみ出さず操作できることを確認します。リポジトリの必須チェックは `npm run site:test` と `git diff --check` です。

## 設計の根拠

- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/get-started/)と[Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/): 静的ファイルの配信と独立したサブドメインの接続に使います。
- SHIG [55「エラー表示は建設的にする」](https://www.sociomedia.co.jp/9535)、[66「操作の近くでフィードバックする」](https://www.sociomedia.co.jp/9729): 回答欄の近くに結果と次の操作を表示します。
- SHIG [94「音声読み上げに対応する」](https://www.sociomedia.co.jp/9894)、[95「文字の拡大に対応する」](https://www.sociomedia.co.jp/9905): ラベル、結果の読み上げ、キーボード操作、相対単位での文字サイズを用意します。
