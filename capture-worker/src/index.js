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
    <title>sota411 capture</title>
    <link rel="stylesheet" href="/assets/capture.css">
    <script type="module" src="/assets/capture.js"></script>
  </head>
  <body>
    <main class="shell">
      <section class="capture-panel" aria-labelledby="capture-title">
        <p class="eyebrow">private capture</p>
        <h1 id="capture-title">sota411 capture</h1>
        <form id="capture-form" class="capture-form" method="post" action="/api/capture">
          <label class="field">
            <span>URL</span>
            <input id="url" name="url" type="url" inputmode="url" autocomplete="url" placeholder="https://example.com/article">
          </label>
          <label class="field">
            <span>Memo</span>
            <textarea id="text" name="text" rows="10" maxlength="${MAX_TEXT_LENGTH}" placeholder="思いついたこと, 読んだ記事のメモ, あとで整理したい断片"></textarea>
          </label>
          <input type="hidden" id="source" name="source" value="web">
          <button id="submit" type="submit">Send to vault</button>
        </form>
        <p id="status" class="status" role="status" aria-live="polite"></p>
      </section>
    </main>
  </body>
</html>`;

const PAGE_CSS = `:root {
  color-scheme: light;
  --ink: #18211f;
  --muted: #66736e;
  --paper: #f6f3ea;
  --panel: #fffaf0;
  --line: #cfc7b2;
  --accent: #0f766e;
  --accent-strong: #0b4f4a;
  --danger: #9f1239;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  background:
    linear-gradient(120deg, rgba(15, 118, 110, 0.12), transparent 34%),
    linear-gradient(260deg, rgba(77, 98, 84, 0.16), transparent 42%),
    var(--paper);
  color: var(--ink);
  font-family: ui-serif, Georgia, "Yu Mincho", "Hiragino Mincho ProN", serif;
}

.shell {
  display: grid;
  min-height: 100vh;
  place-items: center;
  padding: 28px 16px;
}

.capture-panel {
  width: min(100%, 680px);
  border: 1px solid var(--line);
  background: color-mix(in srgb, var(--panel) 94%, white);
  box-shadow: 0 24px 60px rgba(24, 33, 31, 0.12);
  padding: clamp(24px, 5vw, 44px);
}

.eyebrow {
  margin: 0 0 10px;
  color: var(--accent);
  font: 700 12px/1.2 ui-monospace, "SFMono-Regular", Consolas, monospace;
  letter-spacing: 0;
  text-transform: uppercase;
}

h1 {
  margin: 0 0 28px;
  font-size: clamp(34px, 7vw, 58px);
  line-height: 0.95;
  letter-spacing: 0;
}

.capture-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font: 700 13px/1.2 ui-monospace, "SFMono-Regular", Consolas, monospace;
  letter-spacing: 0;
}

input,
textarea {
  width: 100%;
  border: 1px solid var(--line);
  background: #fffdf7;
  color: var(--ink);
  font: 16px/1.55 ui-sans-serif, system-ui, sans-serif;
  padding: 13px 14px;
}

textarea {
  min-height: 260px;
  resize: vertical;
}

input:focus,
textarea:focus,
button:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--accent) 28%, transparent);
  outline-offset: 2px;
}

button {
  min-height: 48px;
  border: 0;
  background: var(--accent);
  color: white;
  cursor: pointer;
  font: 800 15px/1 ui-monospace, "SFMono-Regular", Consolas, monospace;
  letter-spacing: 0;
}

button:hover {
  background: var(--accent-strong);
}

button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.status {
  min-height: 24px;
  margin: 18px 0 0;
  color: var(--muted);
  font: 14px/1.45 ui-sans-serif, system-ui, sans-serif;
}

.status[data-state="error"] {
  color: var(--danger);
}

@media (max-width: 520px) {
  .shell {
    align-items: stretch;
  }

  .capture-panel {
    min-height: calc(100vh - 56px);
  }
}`;

const PAGE_JS = `const form = document.getElementById("capture-form");
const statusEl = document.getElementById("status");
const submit = document.getElementById("submit");
const urlInput = document.getElementById("url");
const textInput = document.getElementById("text");

const params = new URLSearchParams(window.location.search);
const sharedUrl = params.get("url");
const sharedText = params.get("text");

if (sharedUrl) {
  urlInput.value = sharedUrl;
}

if (sharedText) {
  textInput.value = sharedText;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusEl.dataset.state = "";
  statusEl.textContent = "Sending...";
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

    statusEl.textContent = "Saved: " + result.path;
    form.reset();
  } catch (error) {
    statusEl.dataset.state = "error";
    statusEl.textContent = error instanceof Error ? error.message : "Capture failed";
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
