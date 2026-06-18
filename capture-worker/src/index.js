import { createRemoteJWKSet, jwtVerify } from "jose";

const MAX_BODY_BYTES = 32768;
const MAX_TEXT_LENGTH = 20000;
const MAX_URL_LENGTH = 2048;
const CAPTURE_HEADER = "x-capture-request";
const CAPTURE_HEADER_VALUE = "1";
const JSON_CONTENT_TYPE_RE = /^application\/json(?:\s*;|$)/i;
const URL_RE = /https?:\/\/[^\s<>"')\]]+/i;

const SECURITY_HEADERS = {
  "Content-Security-Policy": [
    "default-src 'none'",
    "base-uri 'none'",
    "connect-src 'self'",
    "font-src 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "img-src 'self' data:",
    "object-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "upgrade-insecure-requests",
  ].join("; "),
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

const PAGE_HTML = `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Capture</title>
    <link rel="stylesheet" href="/assets/capture.css">
    <script type="module" src="/assets/capture.js"></script>
  </head>
  <body>
    <main class="workspace" data-target="journal">
      <aside class="sidebar" aria-label="保存ビュー">
        <button id="new-note" class="new-button" type="button" aria-label="新規メモ">+</button>
        <nav class="nav-list" aria-label="分類">
          <a class="nav-item is-current" href="/">
            <span class="nav-icon">=</span>
            <span>すべて</span>
          </a>
          <a class="nav-item" href="/">
            <span class="nav-icon">#</span>
            <span>知識メモ</span>
          </a>
          <a class="nav-item" href="/">
            <span class="nav-icon">•</span>
            <span>ジャーナル</span>
          </a>
          <a class="nav-item" href="/">
            <span class="nav-icon">*</span>
            <span>お気に入り</span>
          </a>
          <a class="nav-item" href="/">
            <span class="nav-icon">□</span>
            <span>アーカイブ</span>
          </a>
        </nav>
        <div class="sidebar-footer" aria-label="設定">
          <span class="small-icon">⌂</span>
          <span class="small-icon">⚙</span>
        </div>
      </aside>

      <section class="note-list" aria-label="最近のメモ">
        <div class="search-row">
          <label class="search-box">
            <span aria-hidden="true">⌕</span>
            <input id="search" type="search" placeholder="メモを検索" autocomplete="off">
          </label>
          <button class="sort-button" type="button" aria-label="並び替え">↕</button>
        </div>
        <p class="date-label">今日</p>
        <div class="capture-feed">
          <article class="feed-card is-active" data-feed-route="knowledge">
            <span class="feed-icon">↗</span>
            <div>
              <h2>デザインのインスピレーション</h2>
              <p>https://www.awwwards.com/</p>
            </div>
            <time>9:41</time>
          </article>
          <article class="feed-card" data-feed-route="journal">
            <span class="feed-icon">▣</span>
            <div>
              <h2>本を読んで感じたこと</h2>
              <p>人は、経験を通じてしか学べない。</p>
            </div>
            <time>9:32</time>
          </article>
          <article class="feed-card" data-feed-route="knowledge">
            <span class="feed-icon">↗</span>
            <div>
              <h2>プロダクト開発の考え方</h2>
              <p>https://www.paulgraham.com/startupideas.html</p>
            </div>
            <time>8:15</time>
          </article>
          <article class="feed-card" data-feed-route="journal">
            <span class="feed-icon">⌒</span>
            <div>
              <h2>朝の散歩で思いついたこと</h2>
              <p>アイデアは移動中に生まれやすい。</p>
            </div>
            <time>7:48</time>
          </article>
        </div>
      </section>

      <section class="composer" aria-labelledby="capture-title">
        <form id="capture-form" class="capture-form" method="post" action="/api/capture">
          <header class="composer-topbar">
            <button id="close-note" class="ghost-button close-button" type="button" aria-label="閉じる">閉じる</button>
            <h1 id="capture-title">Capture</h1>
            <button id="submit" class="save-button" type="submit">保存</button>
          </header>

          <label class="url-field">
            <span class="visually-hidden">URL</span>
            <input id="url" name="url" type="url" inputmode="url" autocomplete="url" placeholder="メモを入力、またはURLを貼り付け">
            <button id="clear-url" class="clear-button" type="button" aria-label="URLを削除">×</button>
          </label>

          <label class="memo-field">
            <span class="visually-hidden">Memo</span>
            <textarea id="text" name="text" rows="10" maxlength="${MAX_TEXT_LENGTH}" placeholder="いまの考えや、あとで読みたいURLをここに入力..."></textarea>
          </label>

          <div id="url-preview" class="url-preview" hidden>
            <div>
              <strong id="preview-title">URLメモ</strong>
              <span id="preview-host">capture</span>
            </div>
            <span class="preview-mark" aria-hidden="true">W.</span>
          </div>

          <div class="composer-footer">
            <div class="tool-strip" aria-label="入力補助">
              <button class="tool-button" type="button" data-focus="url" aria-label="URLを追加">⌁</button>
              <span class="tool-button" aria-hidden="true">▧</span>
              <span class="tool-button" aria-hidden="true">◇</span>
              <span class="tool-button" aria-hidden="true">☆</span>
            </div>
            <div class="capture-meta">
              <span id="target-label">03_journal/inbox</span>
              <span id="text-count">0 / ${MAX_TEXT_LENGTH}</span>
            </div>
          </div>

          <input type="hidden" id="source" name="source" value="web">
          <p id="status" class="status" role="status" aria-live="polite"></p>
        </form>
      </section>
    </main>
  </body>
</html>`;

const PAGE_CSS = `:root {
  color-scheme: light;
  --ink: #151515;
  --muted: #767676;
  --quiet: #a7a7a7;
  --paper: #f7f7f5;
  --surface: rgba(255, 255, 255, 0.78);
  --surface-strong: #ffffff;
  --sidebar: rgba(246, 246, 244, 0.84);
  --field: #f1f1ef;
  --line: rgba(24, 24, 24, 0.09);
  --line-strong: rgba(24, 24, 24, 0.14);
  --accent: #111111;
  --danger: #b4233a;
  --success: #3f7a54;
  --shadow: rgba(20, 20, 20, 0.10);
  --soft-shadow: rgba(20, 20, 20, 0.06);
}

* {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

body {
  margin: 0;
  min-height: 100vh;
  background: radial-gradient(circle at 50% 20%, #ffffff 0, var(--paper) 56%, #efefed 100%);
  color: var(--ink);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Hiragino Sans", "Yu Gothic", "Segoe UI", sans-serif;
  -webkit-font-smoothing: antialiased;
}

.workspace {
  width: min(100vw, 1440px);
  min-height: 100vh;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 190px minmax(380px, 1fr) minmax(420px, 0.82fr);
  padding: 26px;
  gap: 0;
}

.sidebar,
.note-list,
.composer {
  min-height: calc(100vh - 52px);
  border: 1px solid var(--line);
  background: var(--surface);
  backdrop-filter: blur(24px);
}

.sidebar {
  display: flex;
  flex-direction: column;
  border-radius: 24px 0 0 24px;
  border-right: 0;
  background: var(--sidebar);
  padding: 20px 12px;
}

.new-button {
  width: 142px;
  min-height: 46px;
  margin: 0 auto 28px;
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  background: var(--surface-strong);
  box-shadow: 0 10px 28px var(--soft-shadow);
  color: var(--ink);
  cursor: pointer;
  font-size: 22px;
  line-height: 1;
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  border-radius: 10px;
  padding: 0 12px;
  color: #646464;
  text-decoration: none;
  font-size: 14px;
  font-weight: 520;
}

.nav-item.is-current {
  background: rgba(0, 0, 0, 0.055);
  color: var(--ink);
}

.nav-icon,
.small-icon,
.feed-icon {
  width: 18px;
  display: inline-grid;
  place-items: center;
  color: #555555;
  font-family: ui-monospace, "SFMono-Regular", Menlo, monospace;
  font-size: 14px;
}

.sidebar-footer {
  margin-top: auto;
  display: flex;
  gap: 12px;
  padding: 0 12px;
}

.note-list {
  border-right: 0;
  padding: 26px 22px;
  overflow: hidden;
}

.search-row {
  display: grid;
  grid-template-columns: 1fr 34px;
  gap: 10px;
  align-items: center;
}

.search-box {
  height: 44px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-radius: 13px;
  background: var(--field);
  padding: 0 14px;
  color: var(--quiet);
}

.search-box input {
  height: 100%;
  min-height: 0;
  padding: 0;
  border: 0;
  background: transparent;
}

.sort-button,
.ghost-button,
.tool-button,
.clear-button {
  border: 0;
  background: transparent;
  color: var(--ink);
  cursor: pointer;
}

.sort-button {
  height: 34px;
  border-radius: 10px;
  color: var(--muted);
  font-size: 18px;
}

.date-label {
  margin: 26px 0 12px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
}

.capture-feed {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.feed-card {
  min-height: 84px;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) 44px;
  gap: 14px;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.58);
  padding: 14px 16px;
}

.feed-card.is-active {
  background: var(--surface-strong);
  box-shadow: 0 16px 40px var(--soft-shadow);
}

.feed-card h2 {
  margin: 0 0 5px;
  color: var(--ink);
  font-size: 14px;
  font-weight: 720;
}

.feed-card p {
  margin: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.feed-card time {
  align-self: start;
  color: var(--quiet);
  font-size: 12px;
  text-align: right;
}

.composer {
  border-radius: 0 24px 24px 0;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 30px 90px var(--shadow);
}

.capture-form {
  min-height: calc(100vh - 52px);
  display: grid;
  grid-template-rows: auto auto minmax(210px, 1fr) auto auto auto;
  padding: 26px;
}

.composer-topbar {
  display: grid;
  grid-template-columns: 80px 1fr 80px;
  align-items: center;
  min-height: 36px;
}

.composer-topbar h1 {
  margin: 0;
  color: transparent;
  font-size: 1px;
}

.ghost-button {
  padding: 0;
  justify-self: start;
  font-size: 14px;
}

.save-button {
  min-height: 36px;
  justify-self: end;
  border: 0;
  border-radius: 11px;
  background: var(--accent);
  color: #ffffff;
  cursor: pointer;
  font-size: 14px;
  font-weight: 700;
  padding: 0 16px;
}

.url-field {
  position: relative;
  display: block;
  margin: 20px 0 12px;
}

.memo-field {
  display: block;
}

input,
textarea {
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--ink);
  font: 16px/1.6 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Hiragino Sans", "Yu Gothic", sans-serif;
}

input::placeholder,
textarea::placeholder {
  color: #868686;
}

input:focus,
textarea:focus {
  outline: 0;
}

button:focus-visible,
a:focus-visible {
  outline: 3px solid rgba(0, 0, 0, 0.16);
  outline-offset: 2px;
}

.url-field input {
  min-height: 42px;
  border-radius: 13px;
  background: var(--field);
  padding: 0 42px 0 14px;
  font-size: 14px;
}

.clear-button {
  position: absolute;
  top: 50%;
  right: 11px;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  transform: translateY(-50%);
  color: var(--muted);
  font-size: 16px;
}

textarea {
  min-height: 100%;
  resize: none;
  padding: 22px 2px;
  font-size: 20px;
  line-height: 1.75;
}

.url-preview {
  width: min(100%, 310px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border: 1px solid var(--line-strong);
  border-radius: 12px;
  background: var(--surface-strong);
  padding: 14px 16px;
  box-shadow: 0 18px 42px var(--soft-shadow);
}

.url-preview strong,
.url-preview span {
  display: block;
}

.url-preview strong {
  font-size: 13px;
  line-height: 1.35;
}

.url-preview span {
  margin-top: 3px;
  color: var(--muted);
  font-size: 12px;
}

.preview-mark {
  color: var(--ink) !important;
  font-size: 34px !important;
  font-weight: 900;
  letter-spacing: 0;
}

.composer-footer {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 20px;
  align-items: end;
  border-top: 1px solid var(--line);
  padding-top: 14px;
}

.tool-strip {
  display: flex;
  gap: 16px;
}

.tool-button {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  color: #303030;
  font-size: 18px;
  display: inline-grid;
  place-items: center;
}

.capture-meta {
  display: flex;
  justify-content: flex-end;
  gap: 14px;
  color: var(--quiet);
  font-size: 12px;
  line-height: 1.4;
}

.status {
  min-height: 20px;
  margin: 12px 0 0;
  color: var(--success);
  font-size: 13px;
  line-height: 1.45;
  text-align: right;
}

.status[data-state="error"] {
  color: var(--danger);
}

.save-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@media (hover: hover) {
  .nav-item:hover,
  .sort-button:hover,
  .tool-button:hover,
  .clear-button:hover {
    background: rgba(0, 0, 0, 0.055);
  }

  .feed-card:hover {
    background: var(--surface-strong);
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
  }
}

@media (max-width: 1080px) {
  .workspace {
    grid-template-columns: 160px minmax(340px, 1fr) minmax(390px, 0.95fr);
    padding: 18px;
  }

  .new-button {
    width: 112px;
  }
}

@media (max-width: 820px) {
  body {
    background: #ffffff;
  }

  .workspace {
    width: 100vw;
    min-height: 100svh;
    display: block;
    padding: 0;
  }

  .sidebar,
  .note-list {
    display: none;
  }

  .composer {
    min-height: 100svh;
    border: 0;
    border-radius: 0;
    box-shadow: none;
    background: #ffffff;
  }

  .capture-form {
    min-height: 100svh;
    grid-template-rows: auto auto minmax(260px, 1fr) auto auto auto;
    padding: max(18px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
  }

  .composer-topbar {
    grid-template-columns: 62px 1fr 62px;
  }

  .url-field {
    margin-top: 34px;
  }

  textarea {
    padding-top: 24px;
    font-size: 17px;
    line-height: 1.75;
  }

  .url-preview {
    width: 100%;
    margin-bottom: 18px;
  }

  .composer-footer {
    grid-template-columns: 1fr auto;
    align-items: center;
    border-top: 0;
    padding-top: 0;
  }

  .capture-meta {
    display: none;
  }

  .tool-strip {
    gap: 8px;
  }

  .tool-button {
    width: auto;
    min-width: 42px;
    height: 42px;
    border-radius: 999px;
    background: var(--field);
  }

  .status {
    text-align: left;
  }
}

@media (max-width: 380px) {
  .capture-form {
    padding-inline: 12px;
  }

  .tool-button {
    min-width: 38px;
  }
}`;

const PAGE_JS = `const form = document.getElementById("capture-form");
const statusEl = document.getElementById("status");
const submit = document.getElementById("submit");
const urlInput = document.getElementById("url");
const textInput = document.getElementById("text");
const workspace = document.querySelector(".workspace");
const feedCards = Array.from(document.querySelectorAll(".feed-card"));
const targetLabel = document.getElementById("target-label");
const textCount = document.getElementById("text-count");
const preview = document.getElementById("url-preview");
const previewTitle = document.getElementById("preview-title");
const previewHost = document.getElementById("preview-host");
const clearUrl = document.getElementById("clear-url");
const urlTool = document.querySelector("[data-focus='url']");
const newNote = document.getElementById("new-note");
const closeNote = document.getElementById("close-note");
const sortButton = document.querySelector(".sort-button");
const feed = document.querySelector(".capture-feed");

const params = new URLSearchParams(window.location.search);
const sharedUrl = params.get("url");
const sharedText = params.get("text");

if (sharedUrl) {
  urlInput.value = sharedUrl;
}

if (sharedText) {
  textInput.value = sharedText;
}

function detectTarget() {
  return urlInput.value.trim() || /https?:\\/\\/[^\\s<>"')\\]]+/i.test(textInput.value) ? "knowledge" : "journal";
}

function detectedUrl() {
  const explicitUrl = urlInput.value.trim();
  if (explicitUrl) {
    return explicitUrl;
  }
  const match = textInput.value.match(/https?:\\/\\/[^\\s<>"')\\]]+/i);
  return match ? match[0] : "";
}

function formatHost(value) {
  try {
    return new URL(value).hostname;
  } catch (_error) {
    return "URL";
  }
}

function updateInterface() {
  const target = detectTarget();
  const url = detectedUrl();
  workspace.dataset.target = target;
  for (const card of feedCards) {
    card.classList.toggle("is-active", card.dataset.feedRoute === target);
  }
  targetLabel.textContent = target === "knowledge" ? "04_knowledge/inbox" : "03_journal/inbox";
  textCount.textContent = textInput.value.length + " / ${MAX_TEXT_LENGTH}";
  preview.hidden = !url;
  if (url) {
    previewTitle.textContent = target === "knowledge" ? "URLとして保存" : "メモとして保存";
    previewHost.textContent = formatHost(url);
  }
}

function resetComposer() {
  form.reset();
  statusEl.dataset.state = "";
  statusEl.textContent = "";
  updateInterface();
  textInput.focus();
}

urlInput.addEventListener("input", updateInterface);
textInput.addEventListener("input", updateInterface);
clearUrl.addEventListener("click", () => {
  urlInput.value = "";
  urlInput.focus();
  updateInterface();
});
urlTool.addEventListener("click", () => {
  urlInput.focus();
});
newNote.addEventListener("click", resetComposer);
closeNote.addEventListener("click", resetComposer);
sortButton.addEventListener("click", () => {
  for (const card of Array.from(feed.children).reverse()) {
    feed.appendChild(card);
  }
});
updateInterface();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusEl.dataset.state = "";
  statusEl.textContent = "保存中...";
  submit.disabled = true;

  try {
    const response = await fetch("/api/capture", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-Capture-Request": "1",
      },
      body: JSON.stringify({
        text: textInput.value,
        url: urlInput.value,
        source: "web",
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Capture failed");
    }

    statusEl.textContent = "保存しました: " + result.path;
    form.reset();
    updateInterface();
  } catch (error) {
    statusEl.dataset.state = "error";
    statusEl.textContent = error instanceof Error ? error.message : "保存に失敗しました";
  } finally {
    submit.disabled = false;
  }
});`;

export function createHandler(options = {}) {
  const verifyAccessJwt = options.verifyAccessJwt || verifyCloudflareAccessJwt;
  const writeCapture = options.writeCapture || writeCaptureToGitHub;
  const now = options.now || (() => new Date());
  const createId = options.createId || createRandomId;

  return async function handleRequest(request, env) {
    try {
      await verifyAccessJwt(request, env);

      const url = new URL(request.url);
      if (request.method === "GET" && url.pathname === "/") {
        return htmlResponse(PAGE_HTML);
      }
      if (request.method === "GET" && url.pathname === "/assets/capture.css") {
        return textResponse(PAGE_CSS, "text/css; charset=utf-8");
      }
      if (request.method === "GET" && url.pathname === "/assets/capture.js") {
        return textResponse(PAGE_JS, "text/javascript; charset=utf-8");
      }
      if (request.method === "POST" && url.pathname === "/api/capture") {
        return await handleCapture(request, env, { writeCapture, now, createId });
      }
      return jsonResponse({ error: "Not found" }, 404);
    } catch (error) {
      if (error instanceof CaptureError) {
        return jsonResponse({ error: error.message }, error.status);
      }
      console.error("capture-worker error", publicError(error));
      return jsonResponse({ error: "Internal server error" }, 500);
    }
  };
}

async function handleCapture(request, env, options) {
  enforcePostRequest(request, env);
  const payload = await readJsonPayload(request);
  const capture = normalizeCapturePayload(payload);
  const createdAt = options.now();
  const id = options.createId();
  const path = buildCapturePath(capture, createdAt, id);
  const content = renderMarkdown(capture, createdAt);
  const commitSha = await options.writeCapture({ env, path, content });
  return jsonResponse({ ok: true, path, commitSha }, 201);
}

function enforcePostRequest(request, env) {
  requireEnv(env, ["ALLOWED_ORIGIN"]);
  const origin = request.headers.get("origin");
  if (origin !== env.ALLOWED_ORIGIN) {
    throw new CaptureError(403, "Invalid origin");
  }
  if (request.headers.get(CAPTURE_HEADER) !== CAPTURE_HEADER_VALUE) {
    throw new CaptureError(403, "Missing capture header");
  }
  const contentType = request.headers.get("content-type") || "";
  if (!JSON_CONTENT_TYPE_RE.test(contentType)) {
    throw new CaptureError(415, "Content-Type must be application/json");
  }
}

async function readJsonPayload(request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    throw new CaptureError(413, "Request body is too large");
  }
  const bodyText = await request.text();
  if (new TextEncoder().encode(bodyText).length > MAX_BODY_BYTES) {
    throw new CaptureError(413, "Request body is too large");
  }
  try {
    return JSON.parse(bodyText);
  } catch (_error) {
    throw new CaptureError(400, "Request body must be valid JSON");
  }
}

export function normalizeCapturePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new CaptureError(400, "Request body must be an object");
  }

  const text = optionalString(payload.text, "text").trim();
  const suppliedUrl = optionalString(payload.url, "url").trim();
  const source = optionalString(payload.source, "source").trim() || "web";

  if (text.length > MAX_TEXT_LENGTH) {
    throw new CaptureError(400, "Text is too long");
  }
  if (suppliedUrl.length > MAX_URL_LENGTH) {
    throw new CaptureError(400, "URL is too long");
  }
  if (source !== "web" && source !== "android") {
    throw new CaptureError(400, "Source is invalid");
  }

  const detectedUrl = suppliedUrl || detectFirstUrl(text);
  const normalizedUrl = detectedUrl ? normalizeHttpUrl(detectedUrl, "url") : "";
  if (!text && !normalizedUrl) {
    throw new CaptureError(400, "Text or URL is required");
  }

  return {
    text,
    url: normalizedUrl,
    source,
    target: normalizedUrl ? "knowledge" : "journal",
  };
}

function optionalString(value, fieldName) {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string") {
    throw new CaptureError(400, `${fieldName} must be a string`);
  }
  return value;
}

function detectFirstUrl(text) {
  const match = text.match(URL_RE);
  return match ? match[0] : "";
}

function normalizeHttpUrl(value, fieldName) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch (_error) {
    throw new CaptureError(400, `${fieldName} must be a valid URL`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new CaptureError(400, `${fieldName} must use http or https`);
  }
  return parsed.toString();
}

export function buildCapturePath(capture, createdAt, id) {
  const parts = formatTokyoParts(createdAt);
  const root = capture.target === "knowledge" ? "04_knowledge/inbox" : "03_journal/inbox";
  return `${root}/${parts.year}/${parts.month}/${parts.year}${parts.month}${parts.day}-${parts.hour}${parts.minute}${parts.second}-${id}.md`;
}

function renderMarkdown(capture, createdAt) {
  const tags = capture.target === "knowledge" ? ["capture", "url"] : ["capture", "memo"];
  const body = capture.text || capture.url;
  const urlLine = capture.url ? `url: ${yamlString(capture.url)}\n` : "";
  const sourceUrl = capture.url ? `\nSource: <${capture.url}>\n` : "";
  return `---\ncreated: ${yamlString(createdAt.toISOString())}\nsource: ${yamlString(capture.source)}\n${urlLine}status: inbox\ntags:\n${tags.map((tag) => `  - ${tag}`).join("\n")}\n---\n\n${body}\n${sourceUrl}`;
}

function yamlString(value) {
  return JSON.stringify(value);
}

function formatTokyoParts(date) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const values = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  };
}

export async function writeCaptureToGitHub({ env, path, content }) {
  requireEnv(env, [
    "GITHUB_TOKEN",
    "GITHUB_OWNER",
    "GITHUB_REPO",
    "GITHUB_BRANCH",
    "GITHUB_AUTHOR_NAME",
    "GITHUB_AUTHOR_EMAIL",
  ]);

  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${path}`;
  const response = await fetch(apiUrl, {
    method: "PUT",
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "sota411-capture-worker",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({
      message: `capture: add ${path}`,
      content: base64EncodeUtf8(content),
      branch: env.GITHUB_BRANCH,
      committer: {
        name: env.GITHUB_AUTHOR_NAME,
        email: env.GITHUB_AUTHOR_EMAIL,
      },
      author: {
        name: env.GITHUB_AUTHOR_NAME,
        email: env.GITHUB_AUTHOR_EMAIL,
      },
    }),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("github content write failed", {
      status: response.status,
      message: typeof result.message === "string" ? result.message : "unknown",
    });
    throw new CaptureError(502, "GitHub write failed");
  }
  if (!result.commit || typeof result.commit.sha !== "string") {
    throw new CaptureError(502, "GitHub response is missing commit SHA");
  }
  return result.commit.sha;
}

function base64EncodeUtf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

export async function verifyCloudflareAccessJwt(request, env) {
  requireEnv(env, ["TEAM_DOMAIN", "POLICY_AUD", "ALLOWED_EMAIL"]);
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) {
    throw new CaptureError(403, "Missing Cloudflare Access token");
  }
  const teamDomain = normalizeHttpUrl(env.TEAM_DOMAIN, "TEAM_DOMAIN");
  if (!teamDomain.startsWith("https://")) {
    throw new CaptureError(500, "TEAM_DOMAIN must use https");
  }
  const jwks = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", teamDomain));
  let payload;
  try {
    const result = await jwtVerify(token, jwks, {
      issuer: teamDomain.replace(/\/$/, ""),
      audience: env.POLICY_AUD,
    });
    payload = result.payload;
  } catch (_error) {
    throw new CaptureError(403, "Invalid Cloudflare Access token");
  }
  if (payload.email !== env.ALLOWED_EMAIL) {
    throw new CaptureError(403, "Email is not allowed");
  }
}

function requireEnv(env, names) {
  for (const name of names) {
    if (!env || typeof env[name] !== "string" || env[name].trim() === "") {
      throw new CaptureError(500, `Missing required environment variable: ${name}`);
    }
  }
}

function createRandomId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function htmlResponse(body, status = 200) {
  return textResponse(body, "text/html; charset=utf-8", status);
}

function textResponse(body, contentType, status = 200) {
  return new Response(body, {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": contentType,
    },
  });
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function publicError(error) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return { name: "UnknownError", message: "unknown" };
}

export class CaptureError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "CaptureError";
    this.status = status;
  }
}

export default {
  fetch: createHandler(),
};
