import { createRemoteJWKSet, jwtVerify } from "jose";

const MAX_BODY_BYTES = 32768;
const MAX_TEXT_LENGTH = 20000;
const MAX_URL_LENGTH = 2048;
const MAX_TITLE_HTML_BYTES = 65536;
const TITLE_FETCH_TIMEOUT_MS = 3000;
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
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/assets/capture.css">
    <script type="module" src="/assets/capture.js"></script>
  </head>
  <body>
    <main class="workspace" data-target="journal">
      <section class="composer" aria-labelledby="capture-title">
        <form id="capture-form" class="capture-form" method="post" action="/api/capture">
          <header class="composer-topbar">
            <h1 id="capture-title">Capture</h1>
          </header>

          <label class="memo-field">
            <span class="visually-hidden">Memo</span>
            <textarea id="text" name="text" rows="10" maxlength="${MAX_TEXT_LENGTH}" placeholder="メモやURLをここに入力..."></textarea>
          </label>

          <div id="url-preview" class="url-preview" hidden>
            <div>
              <strong id="preview-title">URLメモ</strong>
              <span id="preview-host">capture</span>
            </div>
            <span class="preview-mark" aria-hidden="true">W.</span>
          </div>

          <div class="composer-footer">
            <div class="capture-meta">
              <span id="target-label">03_journal/inbox</span>
              <span id="text-count">0 / ${MAX_TEXT_LENGTH}</span>
            </div>
          </div>

          <p id="status" class="status" role="status" aria-live="polite"></p>

          <div class="action-bar" aria-label="入力操作">
            <button id="clear-text" class="action-button clear-text-button" type="button" aria-label="入力を消去">×</button>
            <button id="submit" class="action-button send-button" type="submit" aria-label="保存">↑</button>
          </div>
        </form>
      </section>
    </main>
  </body>
</html>`;

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="18" fill="#111111"/>
  <path d="M19 33h20.5l-8.4 8.4 4.2 4.2L51 30 35.3 14.4l-4.2 4.2 8.4 8.4H19v6Z" fill="#ffffff"/>
  <circle cx="17" cy="47" r="4" fill="#ffffff" opacity=".55"/>
</svg>`;

const PAGE_CSS = `:root {
  color-scheme: light;
  --ink: #151515;
  --muted: #767676;
  --quiet: #a7a7a7;
  --paper: #f7f7f5;
  --surface: rgba(255, 255, 255, 0.78);
  --surface-strong: #ffffff;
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
  grid-template-columns: minmax(320px, 760px);
  place-content: center;
  padding: 26px;
}

.composer {
  min-height: calc(100vh - 52px);
  border: 1px solid var(--line);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(24px);
  box-shadow: 0 30px 90px var(--shadow);
}

.capture-form {
  min-height: calc(100vh - 52px);
  display: grid;
  grid-template-rows: auto minmax(250px, 1fr) auto auto auto auto;
  padding: 26px;
}

.composer-topbar {
  display: flex;
  align-items: center;
  min-height: 36px;
}

.composer-topbar h1 {
  margin: 0;
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
}

.memo-field {
  display: block;
  margin-top: 26px;
}

textarea {
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--ink);
  font: 16px/1.6 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Hiragino Sans", "Yu Gothic", sans-serif;
}

textarea::placeholder {
  color: #868686;
}

textarea:focus {
  outline: 0;
}

button:focus-visible,
a:focus-visible {
  outline: 3px solid rgba(0, 0, 0, 0.16);
  outline-offset: 2px;
}

textarea {
  min-height: 100%;
  resize: none;
  overflow: auto;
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
  grid-template-columns: 1fr;
  border-top: 1px solid var(--line);
  padding-top: 14px;
}

.capture-meta {
  display: flex;
  justify-content: space-between;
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

.action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding-top: 16px;
}

.action-button {
  width: 48px;
  height: 48px;
  border: 0;
  border-radius: 999px;
  cursor: pointer;
  display: inline-grid;
  place-items: center;
  font-size: 26px;
  line-height: 1;
  box-shadow: 0 12px 30px var(--soft-shadow);
}

.clear-text-button {
  background: #eeeeec;
  color: var(--ink);
  font-size: 30px;
  font-weight: 300;
}

.send-button {
  background: var(--accent);
  color: #ffffff;
  font-weight: 500;
}

.action-button:disabled {
  cursor: default;
  opacity: 0.7;
}

.clear-text-button:disabled,
.send-button:disabled {
  background: #eeeeec;
  color: #9a9a9a;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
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
    grid-template-columns: minmax(320px, 720px);
    padding: 18px;
  }
}

@media (max-width: 820px) {
  body {
    background: #ffffff;
    height: 100svh;
    overflow: hidden;
  }

  .workspace {
    width: 100vw;
    height: 100svh;
    min-height: 0;
    display: block;
    padding: 0;
    overflow: hidden;
  }

  .composer {
    height: 100svh;
    min-height: 0;
    border: 0;
    border-radius: 0;
    box-shadow: none;
    background: #ffffff;
  }

  .capture-form {
    height: 100svh;
    min-height: 0;
    grid-template-rows: auto minmax(0, 1fr) auto auto auto auto;
    padding: max(18px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
    overflow: hidden;
  }

  .composer-topbar {
    min-height: 40px;
  }

  .memo-field {
    margin-top: 34px;
  }

  textarea {
    height: 100%;
    min-height: 0;
    padding-top: 24px;
    font-size: 17px;
    line-height: 1.75;
  }

  .url-preview {
    width: 100%;
    margin-bottom: 18px;
  }

  .composer-footer {
    border-top: 0;
    padding-top: 0;
  }

  .capture-meta {
    display: flex;
  }

  .status {
    text-align: left;
  }

  .action-bar {
    padding-top: 18px;
  }
}

@media (max-width: 380px) {
  .capture-form {
    padding-inline: 12px;
  }
}`;

const PAGE_JS = `const form = document.getElementById("capture-form");
const statusEl = document.getElementById("status");
const submit = document.getElementById("submit");
const clearText = document.getElementById("clear-text");
const textInput = document.getElementById("text");
const workspace = document.querySelector(".workspace");
const targetLabel = document.getElementById("target-label");
const textCount = document.getElementById("text-count");
const preview = document.getElementById("url-preview");
const previewTitle = document.getElementById("preview-title");
const previewHost = document.getElementById("preview-host");

const params = new URLSearchParams(window.location.search);
const sharedUrl = params.get("url");
const sharedText = params.get("text");
let isSubmitting = false;

if (sharedText) {
  textInput.value = sharedText;
}

if (sharedUrl) {
  textInput.value = textInput.value ? textInput.value + "\\n" + sharedUrl : sharedUrl;
}

function detectTarget() {
  return /https?:\\/\\/[^\\s<>"')\\]]+/i.test(textInput.value) ? "knowledge" : "journal";
}

function detectedUrl() {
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
  const hasText = Boolean(textInput.value.trim());
  workspace.dataset.target = target;
  targetLabel.textContent = target === "knowledge" ? "04_knowledge/inbox" : "03_journal/inbox";
  textCount.textContent = textInput.value.length + " / ${MAX_TEXT_LENGTH}";
  clearText.disabled = !hasText || isSubmitting;
  submit.disabled = !hasText || isSubmitting;
  preview.hidden = !url;
  if (url) {
    previewTitle.textContent = target === "knowledge" ? "URLとして保存" : "メモとして保存";
    previewHost.textContent = formatHost(url);
  }
}

textInput.addEventListener("input", updateInterface);
clearText.addEventListener("click", () => {
  textInput.value = "";
  statusEl.dataset.state = "";
  statusEl.textContent = "";
  textInput.focus();
  updateInterface();
});
updateInterface();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!textInput.value.trim()) {
    return;
  }
  const requestStartedAt = performance.now();
  statusEl.dataset.state = "";
  statusEl.textContent = "保存中...";
  isSubmitting = true;
  updateInterface();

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
        source: "web",
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Capture failed");
    }

    const elapsedMs = Math.round(performance.now() - requestStartedAt);
    const savedTo = result.path || (result.target === "knowledge" ? "04_knowledge/inbox" : "03_journal/inbox");
    statusEl.textContent = (result.queued ? "保存を受け付けました: " : "保存しました: ") + savedTo + " (" + elapsedMs + "ms)";
    form.reset();
    updateInterface();
  } catch (error) {
    statusEl.dataset.state = "error";
    statusEl.textContent = error instanceof Error ? error.message : "保存に失敗しました";
  } finally {
    isSubmitting = false;
    updateInterface();
  }
});`;

export function createHandler(options = {}) {
  const verifyAccessJwt = options.verifyAccessJwt || verifyCloudflareAccessJwt;
  const writeCapture = options.writeCapture || writeCaptureToGitHub;
  const fetchUrlTitle = options.fetchUrlTitle || fetchUrlTitleFromUrl;
  const now = options.now || (() => new Date());
  const createId = options.createId || createRandomId;

  return async function handleRequest(request, env, ctx) {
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
      if (request.method === "GET" && url.pathname === "/favicon.svg") {
        return textResponse(FAVICON_SVG, "image/svg+xml; charset=utf-8");
      }
      if (request.method === "POST" && url.pathname === "/api/capture") {
        return await handleCapture(request, env, { writeCapture, fetchUrlTitle, now, createId }, ctx);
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

async function handleCapture(request, env, options, ctx) {
  const timings = [];
  const startedAt = performance.now();
  enforcePostRequest(request, env);
  timings.push(["guard", performance.now() - startedAt]);
  const parseStartedAt = performance.now();
  const payload = await readJsonPayload(request);
  const capture = normalizeCapturePayload(payload);
  timings.push(["parse", performance.now() - parseStartedAt]);
  const renderStartedAt = performance.now();
  const createdAt = options.now();
  const id = options.createId();

  if (ctx && typeof ctx.waitUntil === "function") {
    const queueStartedAt = performance.now();
    ctx.waitUntil(
      prepareAndWriteCapture({ env, capture, createdAt, id, options })
        .then(({ path, commitSha, title, durationMs }) => {
          console.log("capture write completed", {
            path,
            commitSha,
            title,
            durationMs,
          });
        })
        .catch((error) => {
          console.error("capture write failed", {
            target: capture.target,
            url: capture.url,
            error: publicError(error),
            durationMs: Math.round(performance.now() - queueStartedAt),
          });
        }),
    );
    timings.push(["queue", performance.now() - queueStartedAt]);
    return jsonResponse(
      { ok: true, queued: true, target: capture.target },
      202,
      timingHeaders(timings, startedAt),
    );
  }

  const prepared = await prepareCaptureFile({ capture, createdAt, id, fetchUrlTitle: options.fetchUrlTitle });
  timings.push(["render", performance.now() - renderStartedAt]);
  const writeStartedAt = performance.now();
  const commitSha = await options.writeCapture({ env, path: prepared.path, content: prepared.content });
  timings.push(["github", performance.now() - writeStartedAt]);
  return jsonResponse({ ok: true, path: prepared.path, title: prepared.capture.title, commitSha }, 201, timingHeaders(timings, startedAt));
}

async function prepareAndWriteCapture({ env, capture, createdAt, id, options }) {
  const startedAt = performance.now();
  const prepared = await prepareCaptureFile({ capture, createdAt, id, fetchUrlTitle: options.fetchUrlTitle });
  const commitSha = await options.writeCapture({ env, path: prepared.path, content: prepared.content });
  return {
    path: prepared.path,
    title: prepared.capture.title,
    commitSha,
    durationMs: Math.round(performance.now() - startedAt),
  };
}

async function prepareCaptureFile({ capture, createdAt, id, fetchUrlTitle }) {
  const enrichedCapture = await enrichCaptureTitle(capture, fetchUrlTitle);
  return {
    capture: enrichedCapture,
    path: buildCapturePath(enrichedCapture, createdAt, id),
    content: renderMarkdown(enrichedCapture, createdAt),
  };
}

async function enrichCaptureTitle(capture, fetchUrlTitle) {
  if (!capture.url) {
    return capture;
  }
  let title = "";
  try {
    title = await fetchUrlTitle(capture.url);
  } catch (error) {
    console.warn("capture title fetch failed", {
      url: capture.url,
      error: publicError(error),
    });
  }
  return {
    ...capture,
    title: title || fallbackUrlTitle(capture.url),
  };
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
  const titleSegment = capture.title ? `-${slugifyPathSegment(capture.title)}` : "";
  return `${root}/${parts.year}/${parts.month}/${parts.year}${parts.month}${parts.day}-${parts.hour}${parts.minute}${parts.second}${titleSegment}-${id}.md`;
}

function renderMarkdown(capture, createdAt) {
  const tags = capture.target === "knowledge" ? ["capture", "url"] : ["capture", "memo"];
  const body = capture.text || capture.url;
  const urlLine = capture.url ? `url: ${yamlString(capture.url)}\n` : "";
  const titleLine = capture.title ? `title: ${yamlString(capture.title)}\n` : "";
  const heading = capture.title ? `# ${capture.title}\n\n` : "";
  const sourceUrl = capture.url ? `\nSource: <${capture.url}>\n` : "";
  return `---\ncreated: ${yamlString(createdAt.toISOString())}\nsource: ${yamlString(capture.source)}\n${titleLine}${urlLine}status: inbox\ntags:\n${tags.map((tag) => `  - ${tag}`).join("\n")}\n---\n\n${heading}${body}\n${sourceUrl}`;
}

export async function fetchUrlTitleFromUrl(url) {
  if (shouldSkipTitleFetch(url)) {
    return "";
  }
  const response = await fetch(url, {
    headers: {
      "Accept": "text/html,application/xhtml+xml",
      "User-Agent": "sota411-capture-worker",
    },
    signal: AbortSignal.timeout(TITLE_FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    return "";
  }
  const html = await readLimitedText(response, MAX_TITLE_HTML_BYTES);
  return extractHtmlTitle(html);
}

async function readLimitedText(response, maxBytes) {
  if (!response.body) {
    return "";
  }
  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  while (totalBytes < maxBytes) {
    const result = await reader.read();
    if (result.done) {
      break;
    }
    const chunk = result.value;
    chunks.push(chunk);
    totalBytes += chunk.byteLength;
  }
  await reader.cancel().catch(() => {});
  const bytes = new Uint8Array(Math.min(totalBytes, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    const slice = chunk.subarray(0, Math.min(chunk.byteLength, bytes.length - offset));
    bytes.set(slice, offset);
    offset += slice.byteLength;
    if (offset >= bytes.length) {
      break;
    }
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function extractHtmlTitle(html) {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (!titleMatch) {
    return "";
  }
  return decodeHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim()).slice(0, 160);
}

function decodeHtmlEntities(value) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function fallbackUrlTitle(url) {
  return new URL(url).hostname;
}

function slugifyPathSegment(value) {
  const slug = value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\\/#?%*:|"<>]/g, " ")
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return slug || "untitled";
}

function shouldSkipTitleFetch(url) {
  const hostname = new URL(url).hostname.toLowerCase();
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0" ||
    hostname === "::1" ||
    isPrivateIpv4(hostname)
  );
}

function isPrivateIpv4(hostname) {
  const parts = hostname.split(".");
  if (parts.length !== 4) {
    return false;
  }
  const numbers = parts.map((part) => Number(part));
  if (numbers.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [a, b] = numbers;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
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

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      ...extraHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function timingHeaders(timings, startedAt) {
  const totalMs = performance.now() - startedAt;
  const serverTiming = [...timings, ["total", totalMs]]
    .map(([name, duration]) => `${name};dur=${Math.max(0, duration).toFixed(1)}`)
    .join(", ");
  return {
    "Server-Timing": serverTiming,
  };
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
