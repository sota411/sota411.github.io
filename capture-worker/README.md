# capture-worker

`capture.sota411.me` で動かす Cloudflare Worker です。Cloudflare Access で本人だけを通し、受け取った URL やメモを private Vault repository へ 1 capture 1 Markdown ファイルで同期保存します。

## 保存先とファイル名

- `target: "knowledge"`: `04_knowledge/inbox/YYYY/MM/YYYY-MM-DD_<種別>_<短い説明>_<短いID>.md`
- `target: "journal"`: `03_journal/inbox/YYYY/MM/YYYY-MM-DD_<種別>_<短い説明>_<短いID>.md`

`種別` は、X/Twitter URL が `投稿`、その他の URL が `記事`、URL なしが `メモ` です。`短い説明` は 32 文字以内、ファイル名全体は 64 文字以内です。

## PWA 共有導線

- PWA としての判定に必要な静的アセットは Cloudflare Access JWT 検証より前で返します。対象は `GET /manifest.webmanifest`, `GET /service-worker.js`, `GET /assets/capture.css`, `GET /assets/capture.js`, `GET /assets/self-understanding.js`, `GET /assets/memos.js`, `GET /assets/answers.js`, `GET /assets/study.js`, `GET /assets/study-decks.json`, `GET /favicon.svg`, `GET /icons/icon-192.png`, `GET /icons/icon-512.png` です。これらには secret や Vault 内容を含めません。
- Cloudflare Zero Trust Access が hostname 全体を前段で保護している場合は、上記の静的アセット path へ path-scoped Access application を作成し、`Bypass` policy と `Everyone` include rule を設定します。Worker へ到達する前に Access login へ 302 される場合、Worker 内の公開 route だけでは PWA 資産は公開されません。
- 画面本体の `GET /`, `GET /share`, `POST /share`, `POST /api/capture` は引き続き Cloudflare Access で本人だけに制限します。
- `GET /manifest.webmanifest` は PWA manifest を返します。
- manifest の `share_target` は `POST /share`、`application/x-www-form-urlencoded` です。
- `GET /service-worker.js` は、共有本文を network 送信前に IndexedDB へ一時保存し、`share_id` だけを持つ `/share?share_id=...` へ遷移します。
- `/share` 経由の保存だけを `source: android` として扱います。通常の `GET /` からの保存は `source: web` です。
- `source: android` は署名済み HttpOnly Cookie と request nonce の一致で判定します。client の POST body に `source` が含まれていても保存結果には使いません。

## API

`POST /api/capture`

```json
{
  "text": "共有本文またはメモ",
  "url": "https://example.com/article",
  "title": "共有元タイトル",
  "target": "knowledge",
  "routeNonce": "POST /share で発行された nonce"
}
```

- `target` は必須で、`journal` または `knowledge` だけを受け付けます。
- 成功時は GitHub Contents API の書き込み完了後に HTTP 201 を返し、body に `commitSha` を含めます。
- 成功レスポンスに `queued` は含めません。
- 既存 path 衝突は HTTP 409 として返します。

## 自己理解質問ページ

`GET /self-understanding` は、Capture ページと画面切替ナビゲーションで行き来できる自己理解質問ページです。質問は Vault の `02_work/vault_ops/自己理解質問バンク.md` から読み、回答は `00_self/identity/自己理解質問ログ.md` に 1 問 1 レコードで追記します。

回答 UI は、1つの設問文に対して `賛成` から `反対` までの5段階で答えるクローズド運用です。`A2`, `A1`, `N0`, `B1`, `B2` の5択だけを受け付け、意味は強く賛成、やや賛成、どちらでもない、やや反対、強く反対です。円を選ぶだけでは保存せず、`次へ` を押した時に回答ログへ追記します。理由欄、補足欄、自由記述欄は追加しません。設問文は、賛成側にも反対側にも合理的な利点と代償があるトレードオフ命題にします。質問バンクは `agree_meaning` と `disagree_meaning` を持ち、回答タブでは `賛成/反対` ではなく選ばれた意味ラベルを傾向として集計します。LLM が読む要約は、ローカル生成スクリプトが回答ログと質問バンクから `00_self/identity/自己理解プロフィール.md` として機械生成します。

関連 API:

- `GET /api/self-understanding/questions`: 未回答質問、残数、実行中の生成ジョブを返します。
- `POST /api/self-understanding/answers`: `questionId` と `answer` を受け取り、回答ログへ追記します。
- `POST /api/self-understanding/generation-jobs`: 質問補充ジョブを `queued` で作成します。
- `GET /api/self-understanding/generation-jobs/:id`: 生成ジョブの状態を返します。
- `GET /api/notifications/config`: Push API 用の VAPID public key だけを返します。
- `POST /api/notifications/subscriptions`: Push API の購読情報を Vault に保存します。

質問補充は Worker では実行しません。Worker はジョブを Vault に書き込み、PC 側の `career-vault-question-generator.timer` が `codex exec` を呼び出して質問バンクを補充します。生成スクリプトは fail fast を優先し、Vault の worktree が dirty、互換性のある `codex exec` が見つからない、`git pull --ff-only` が失敗、許可外ファイルに差分がある、生成 JSON が schema や幹枝 quota を満たさない場合は停止します。

生成スクリプトは queued ジョブがない時でも、回答ログに対して `自己理解プロフィール.md` または `自己理解アセスメント状態.md` が古い場合だけ更新して commit/push します。質問生成時の allowlist は、質問バンク、生成ジョブ、自己理解プロフィール、自己理解アセスメント状態の4ファイルだけです。

## 学習ページ

`GET /study` は、JS/TS メソッド、git/Linux コマンド、Web 基礎、SQL 文法を練習するための4択学習画面です。画面本体は他ページと同じく Cloudflare Access で本人だけに制限します。カード内容は公開してよい静的データとして `GET /assets/study-decks.json` で返します。

学習単位は用語カードではなく、各カードにぶら下がる `questions[]` です。回答前は問題文、必要なコード、4択だけを表示し、用語名、説明、正解、出力は表示しません。回答後に正誤、正解、対象用語、説明、コードと出力を表示します。問題タイプは `choose-api`, `code-output`, `code-fill`, `behavior`, `compare` の5種類です。

学習履歴はブラウザの IndexedDB `capture-study` に保存します。store は `reviews` と `history` です。回答履歴は端末ローカルだけに残り、Worker API や Vault へは送信しません。既存の共有復元用 DB `career-vault-capture` には触れません。

SRS は4択の正誤で、`deckId:questionId` をキーに更新します。旧カード単位の進捗は `questionId` を持たないため、新しい問題単位の集計には使いません。不正解の問題は 10分後の due として保存しつつ、セッション内では数問後に再出題します。

| 結果 | 次回 |
|---|---|
| 正解 | 1日後、3日後、その後は ease 倍の間隔で出題します。 |
| 不正解 | 10分後に再出題し、反復回数をリセットします。セッション内でも数問後に再挑戦します。 |

オフライン学習は、最初にオンラインで `/study` を開いた後に有効です。Service Worker が `/study`, `/assets/capture.css`, `/assets/study.js`, `/assets/study-decks.json`, manifest, favicon, 192px icon を cache します。以後の `/study` と学習 asset は stale-while-revalidate で返し、`/` は network-first の cache fallback で返します。Cloudflare Access のログインリダイレクトを cache しないよう、Service Worker は `response.ok && !response.redirected` の場合だけ `cache.put` します。

デッキを追加する場合は `capture-worker/src/decks/` に deck module を追加し、`capture-worker/src/decks/index.js` の `STUDY_DECKS` 配列へ入れます。各 deck は `id`, `title`, `description`, `version`, `cards` を持ちます。各 card は `id`, `front`, `back`, `questions` を必須にします。既存デッキは `withGeneratedQuestions()` で `quizPrompt`, `example`, `tags` から `questions[]` を生成しています。

各 question は `id`, `type`, `prompt`, `explanation`, `choices` を持ちます。`code-output` と `code-fill` は `code` も必須です。`choices` は4件固定で、`correct: true` は1件だけにします。`choose-api` の `prompt` には正解の `front` を含めません。`example` に ` // ` 区切りの出力を書くと、画面ではコードと出力に分けて表示します。question の `id` は学習履歴のキーに使うため、文言修正後も変えないでください。

自己理解質問生成のローカル確認コマンド:

```bash
npm run questions:check
npm run questions:generate
systemctl --user status career-vault-question-generator.timer
journalctl --user -u career-vault-question-generator.service
```

## 必須環境変数

`wrangler.toml` には公開してよい既定値だけを置いています。以下は Cloudflare dashboard または `wrangler secret put` で設定します。

- `GITHUB_TOKEN`: private Vault repository の Contents write 権限を持つ fine-grained token
- `GITHUB_REPO`: 保存先 private repository 名
- `TEAM_DOMAIN`: `https://<team-name>.cloudflareaccess.com`
- `POLICY_AUD`: Cloudflare Access application の AUD tag
- `ALLOWED_EMAIL`: 送信を許可する本人メールアドレス
- `ROUTE_CONTEXT_SECRET`: `/share` route context Cookie の HMAC 署名用 secret
- `VAPID_PUBLIC_KEY`: Push API 購読時にブラウザへ渡す public key
- `VAPID_PRIVATE_KEY`: Push API 通知送信用の private key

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
npm run questions:check
node --check capture-worker/src/index.js
npx wrangler@4.100.0 deploy --dry-run --config capture-worker/wrangler.toml
npm run capture:dev
npm run capture:deploy
```

## Cloudflare 側の設定

1. `capture.sota411.me` を Worker の Custom Domain にします。
2. Cloudflare Access application を作成し、policy で `ALLOWED_EMAIL` の完全一致だけを許可します。
3. Access application の AUD tag を `POLICY_AUD` に設定します。
4. `GITHUB_TOKEN`, `GITHUB_REPO`, `TEAM_DOMAIN`, `POLICY_AUD`, `ALLOWED_EMAIL`, `ROUTE_CONTEXT_SECRET` を Worker secret として設定します。
5. `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` を Worker secret として設定します。
6. GitHub token と VAPID private key は Cloudflare secret として設定し、ブラウザへ渡しません。
7. hostname 全体を Cloudflare Access で保護する場合は、静的 asset 用の path-scoped Access application に `GET /assets/study.js` と `GET /assets/study-decks.json` を追加します。既存設定が `/assets/*` の Bypass なら追加作業は不要です。

## PC 側の質問生成 timer

ローカルの質問生成では、次の環境変数を `%h/.config/career-vault-question-generator.env` に設定します。

```text
VAPID_SUBJECT=mailto:your-address@example.com
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
```

`CAREER_VAULT_DIR` を設定すると、既定の `/home/sota411/Documents/Obsidian Vault/キャリア設計` 以外の Vault を対象にできます。

質問生成に使う Codex CLI は、実行時に候補ごとの `codex exec --help` を確認し、`--ignore-user-config`, `--ignore-rules`, `--sandbox`, `-C`, `--output-last-message` を持つ候補だけを採用します。既定候補は PATH 上の `codex`, `$HOME/.npm-global/bin/codex`, `$HOME/.local/bin/codex`, `/usr/local/bin/codex`, `/usr/bin/codex` です。候補を追加する場合は `CAREER_VAULT_CODEX_CANDIDATES` に `:` 区切りで指定します。`CODEX_BIN` を指定した場合は、その CLI を優先候補として検証し、非互換なら後続候補へ進みます。

## 本番確認

今回のコミットはローカル実装と dry-run までです。本番 deploy と Android 実機確認は実施していないため、Web Share Target は次の確認が完了するまで正式運用の導線として扱いません。

- Android Chrome で PWA としてインストールできる。
- standalone 起動できる。
- 共有メニューに `Vault Capture` が表示される。
- Access 未ログイン状態から共有しても、認証後に `title`, `text`, `url` が入力欄へ復元される。
- 保存成功後に GitHub commit SHA が返り、Vault 側の `career-vault-sync` が dirty worktree で fail fast する。

確認が完了したら、この節に検証日、端末、ブラウザ、Access 認証状態、共有元アプリ、保存先パス、commit SHA を追記します。

PC 側同期の確認コマンド:

```bash
systemctl --user status career-vault-sync.timer
journalctl --user -u career-vault-sync.service
```
