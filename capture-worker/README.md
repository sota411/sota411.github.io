# capture-worker

`capture.sota411.me` で動かすCloudflare Workerです。Cloudflare Accessで本人だけを通し、受け取ったメモをprivate Vault repositoryへ1投稿1Markdownファイルで保存します。

## 保存先

- URLを含む投稿: `04_knowledge/inbox/YYYY/MM/YYYYMMDD-HHmmss-<id>.md`
- URLを含まない投稿: `03_journal/inbox/YYYY/MM/YYYYMMDD-HHmmss-<id>.md`

## 必須環境変数

`wrangler.toml` には公開してよい既定値だけを置いています。以下はCloudflare dashboardまたは `wrangler secret put` で設定します。`GITHUB_TOKEN` は必ずsecretとして設定してください。

- `GITHUB_TOKEN`: private Vault repositoryのcontents write権限を持つfine-grained token
- `GITHUB_REPO`: 保存先private repository名
- `TEAM_DOMAIN`: `https://<team-name>.cloudflareaccess.com`
- `POLICY_AUD`: Cloudflare Access applicationのAUD tag
- `ALLOWED_EMAIL`: 送信を許可する本人メールアドレス

`wrangler.toml` で設定済みの値:

- `ALLOWED_ORIGIN`: `https://capture.sota411.me`
- `GITHUB_OWNER`: `sota411`
- `GITHUB_BRANCH`: `main`
- `GITHUB_AUTHOR_NAME`: `sota411 capture`
- `GITHUB_AUTHOR_EMAIL`: `capture@sota411.me`

## コマンド

```bash
npm install
npm run capture:test
npx wrangler@4.100.0 deploy --dry-run --config capture-worker/wrangler.toml
npm run capture:dev
npm run capture:deploy
```

## Cloudflare側の設定

1. `capture.sota411.me` をWorkerのCustom Domainにします。
2. Cloudflare Access applicationを作成し、policyで `ALLOWED_EMAIL` の完全一致だけを許可します。
3. Access applicationのAUD tagを `POLICY_AUD` に設定します。
4. GitHub tokenはCloudflare secretとして設定し、ブラウザへ渡しません。

## API

`POST /api/capture`

```json
{
  "text": "本文",
  "url": "https://example.com/article",
  "source": "web"
}
```

`url` は省略できます。`text` に `http://` または `https://` のURLが含まれる場合は、自動でURL投稿として扱います。
