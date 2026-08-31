import { createRemoteJWKSet, jwtVerify } from "jose";
import { STUDY_DECKS } from "./decks/index.js";

const MAX_BODY_BYTES = 32768;
const MAX_TEXT_LENGTH = 20000;
const MAX_URL_LENGTH = 2048;
const MAX_TITLE_LENGTH = 500;
const MAX_SHARE_TEXT_LENGTH = 1500;
const MAX_TITLE_HTML_BYTES = 65536;
const TITLE_FETCH_TIMEOUT_MS = 3000;
const MAX_TITLE_REDIRECTS = 3;
const ROUTE_CONTEXT_TTL_MS = 10 * 60 * 1000;
const ROUTE_CONTEXT_COOKIE = "capture_route_context";
const CAPTURE_HEADER = "x-capture-request";
const CAPTURE_HEADER_VALUE = "1";
const JSON_CONTENT_TYPE_RE = /^application\/json(?:\s*;|$)/i;
const FORM_CONTENT_TYPE_RE = /^application\/x-www-form-urlencoded(?:\s*;|$)/i;
const URL_RE = /https?:\/\/[^\s<>"')\]]+/i;
const BAD_FILENAME_CHARS_RE = /[\\/?%*:|"<>]/g;
const QUESTION_BANK_PATH = "02_work/vault_ops/自己理解質問バンク.md";
const ANALYSIS_AXIS_CATALOG_PATH = "02_work/vault_ops/自己理解分析軸カタログ.md";
const TRAIT_CATALOG_PATH = "02_work/vault_ops/自己理解特性カタログ.md";
const QUESTION_LOG_PATH = "00_self/identity/自己理解質問ログ.md";
const GENERATION_JOBS_PATH = "02_work/vault_ops/自己理解質問生成ジョブ.md";
const NOTIFICATION_SUBSCRIPTIONS_PATH = "02_work/vault_ops/自己理解通知購読.md";
const CAPTURE_LIST_ROOTS = ["03_journal/inbox/", "04_knowledge/inbox/"];
const STUDY_DECKS_JSON = JSON.stringify({ decks: STUDY_DECKS });
const MAX_CAPTURE_PAGE_FILES = 40;
const SELF_UNDERSTANDING_ANSWER_VALUES = new Set(["A2", "A1", "N0", "B1", "B2"]);
const GENERATION_ACTIVE_STATUSES = new Set(["queued", "running"]);
const ANSWER_LABELS = {
  A2: "強く賛成",
  A1: "やや賛成",
  N0: "どちらでもない",
  B1: "やや反対",
  B2: "強く反対",
};
const ANSWER_SCORES = {
  A2: 2,
  A1: 1,
  N0: 0,
  B1: -1,
  B2: -2,
};
const SELF_UNDERSTANDING_HEADER = `# 自己理解質問ログ

## 運用方針

- 1問1レコードで残す。
- 回答は \`A2\`, \`A1\`, \`N0\`, \`B1\`, \`B2\` の5段階にする。意味は強く賛成、やや賛成、どちらでもない、やや反対、強く反対とする。
- LLM は、このログを読んで次の質問を調整する。

## 回答ログ

| id | asked_at | domain | axis | pole_a | pole_b | answer | question_intent | source_context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
`;
const GENERATION_JOBS_HEADER = `# 自己理解質問生成ジョブ

| id | status | requested_at | completed_at | result | message |
| --- | --- | --- | --- | --- | --- |
`;
const NOTIFICATION_SUBSCRIPTIONS_HEADER = `# 自己理解通知購読

| id | created_at | endpoint | p256dh | auth | expiration_time | status |
| --- | --- | --- | --- | --- | --- | --- |
`;
const ICON_192_BASE64 =
  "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";
const ICON_512_BASE64 =
  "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";

const SECURITY_HEADERS = {
  "Content-Security-Policy": [
    "default-src 'none'",
    "base-uri 'none'",
    "connect-src 'self'",
    "font-src 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "img-src 'self' data:",
    "manifest-src 'self'",
    "object-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "worker-src 'self'",
    "upgrade-insecure-requests",
  ].join("; "),
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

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
  --surface-strong: #ffffff;
  --field: #f1f1ef;
  --line: rgba(24, 24, 24, 0.09);
  --line-strong: rgba(24, 24, 24, 0.14);
  --accent: #111111;
  --danger: #b4233a;
  --success: #3f7a54;
  --warning: #8a651f;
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
  grid-template-rows: auto minmax(220px, 1fr);
  grid-auto-rows: auto;
  gap: 16px;
  padding: 26px;
}

.composer-topbar,
.self-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
}

.composer-topbar h1,
.self-topbar h1 {
  margin: 0;
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mode-switch {
  display: inline-grid;
  grid-template-columns: repeat(5, minmax(42px, 1fr));
  gap: 3px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #eeeeec;
  padding: 3px;
}

.mode-switch-link {
  min-width: 0;
  min-height: 28px;
  padding: 0 3px;
  display: inline-grid;
  place-items: center;
  border-radius: 999px;
  color: var(--muted);
  font-size: 10px;
  font-weight: 800;
  line-height: 1;
  text-decoration: none;
  white-space: nowrap;
}

.mode-switch-link[aria-current="page"] {
  background: var(--surface-strong);
  color: var(--ink);
  box-shadow: 0 8px 18px var(--soft-shadow);
}

.install-button,
.diagnostics-button {
  min-width: 104px;
  height: 34px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: var(--surface-strong);
  color: var(--ink);
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
  box-shadow: 0 10px 24px var(--soft-shadow);
}

.diagnostics-button {
  min-width: 58px;
}

.install-button:disabled,
.diagnostics-button:disabled {
  cursor: default;
  opacity: 0.62;
}

.field-row {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.field-row span,
.target-label {
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
}

input,
textarea {
  width: 100%;
  min-width: 0;
  border: 0;
  border-radius: 14px;
  background: var(--field);
  color: var(--ink);
  font: 16px/1.6 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Hiragino Sans", "Yu Gothic", sans-serif;
}

input {
  height: 44px;
  padding: 0 14px;
}

textarea {
  min-height: 100%;
  resize: none;
  overflow: auto;
  padding: 18px 14px;
  font-size: 18px;
  line-height: 1.75;
}

input::placeholder,
textarea::placeholder {
  color: #868686;
}

input:focus,
textarea:focus {
  outline: 0;
  box-shadow: inset 0 0 0 2px rgba(0, 0, 0, 0.18);
}

button:focus-visible,
a:focus-visible {
  outline: 3px solid rgba(0, 0, 0, 0.16);
  outline-offset: 2px;
}

.metadata-panel {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: rgba(241, 241, 239, 0.54);
  padding: 0;
}

.metadata-panel summary {
  min-height: 44px;
  display: flex;
  align-items: center;
  padding: 0 14px;
  color: var(--muted);
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
}

.metadata-fields {
  display: grid;
  gap: 12px;
  padding: 0 12px 12px;
}

.target-control {
  display: grid;
  gap: 8px;
  min-inline-size: 0;
  margin: 0;
  border: 0;
  padding: 0;
}

.target-control legend {
  padding: 0;
}

.segments {
  width: fit-content;
  display: inline-grid;
  grid-template-columns: repeat(3, minmax(82px, 1fr));
  gap: 4px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #eeeeec;
  padding: 4px;
}

.segments label {
  display: block;
}

.segments input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.segments span {
  min-height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  color: var(--muted);
  font-size: 13px;
  font-weight: 700;
}

.segments input:checked + span {
  background: var(--surface-strong);
  color: var(--ink);
  box-shadow: 0 8px 18px var(--soft-shadow);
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
  margin: 0;
  color: var(--success);
  font-size: 13px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  text-align: right;
  white-space: pre-line;
}

.status[data-state="error"] {
  color: var(--danger);
}

.status[data-state="warning"] {
  color: var(--warning);
}

.topbar-link {
  display: inline-grid;
  place-items: center;
  text-decoration: none;
}

.self-body {
  width: 100%;
  min-height: 100svh;
  background: #ffffff;
  overflow-x: clip;
}

.self-screen {
  width: min(100%, 1440px);
  max-width: 100%;
  min-width: 0;
  min-height: 100svh;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 760px);
  place-content: center;
  padding: 26px;
  background: #ffffff;
  overflow-x: clip;
}

#memos-app.self-screen,
#answers-app.self-screen {
  width: min(100%, 1440px);
  max-width: 100%;
  min-width: 0;
  place-content: start center;
  align-content: start;
  overflow-x: clip;
}

#study-app.self-screen {
  width: min(100%, 1440px);
  max-width: 100%;
  min-width: 0;
  place-content: start center;
  align-content: start;
  overflow-x: clip;
}

.self-stage {
  min-width: 0;
  min-height: calc(100svh - 52px);
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  gap: 28px;
  padding: 27px;
}

.self-progress {
  display: grid;
  gap: 14px;
}

.self-progress,
.self-question-panel,
.self-bottom {
  width: min(100%, 560px);
  margin-inline: auto;
}

.self-progress-label {
  color: #1f1f1f;
  font-size: 17px;
  font-weight: 700;
  line-height: 1;
}

.self-progress-track {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: #dddddd;
}

.self-progress-fill {
  display: block;
  width: 0%;
  height: 100%;
  border-radius: inherit;
  background: #4a4a4a;
  transition: width 180ms ease;
}

.self-question-panel {
  display: grid;
  align-content: center;
  gap: 42px;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.self-question-meta {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.self-question-text {
  margin: 0;
  color: #1d1d1f;
  font-size: 25px;
  font-weight: 800;
  letter-spacing: 0;
  line-height: 1.55;
  text-align: center;
  overflow-wrap: anywhere;
}

.self-scale-field {
  min-inline-size: 0;
  margin: 0;
  border: 0;
  padding: 0;
}

.self-scale {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  align-items: center;
  justify-items: center;
  column-gap: 20px;
}

.self-scale-option {
  display: grid;
  place-items: center;
  cursor: pointer;
}

.self-scale-option input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.self-scale-circle {
  position: relative;
  display: block;
  border: 3px solid #242424;
  border-radius: 50%;
  background: #ffffff;
  transition: box-shadow 160ms ease, transform 160ms ease;
}

.self-scale-circle::after {
  content: "";
  position: absolute;
  inset: 8px;
  border-radius: 50%;
  background: #333333;
  opacity: 0;
  transition: opacity 160ms ease;
}

.self-scale-circle[data-size="large"] {
  width: 66px;
  height: 66px;
}

.self-scale-circle[data-size="medium"] {
  width: 50px;
  height: 50px;
}

.self-scale-circle[data-size="small"] {
  width: 34px;
  height: 34px;
}

.self-scale-option input:checked + .self-scale-circle {
  box-shadow: 0 0 0 5px #ffffff, 0 0 0 8px #242424;
}

.self-scale-option input:checked + .self-scale-circle::after {
  opacity: 1;
}

.self-scale-option input:focus-visible + .self-scale-circle {
  outline: 3px solid rgba(0, 0, 0, 0.18);
  outline-offset: 7px;
}

.self-scale-labels {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 18px;
  margin-top: 34px;
  color: #1f1f1f;
  font-weight: 800;
  line-height: 1.45;
}

.self-scale-label {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.self-scale-label strong {
  font-size: 17px;
  line-height: 1.2;
}

.self-scale-label small {
  color: #555555;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.self-scale-label:nth-child(2) {
  justify-items: center;
  text-align: center;
}

.self-scale-label:last-child {
  justify-items: end;
  text-align: right;
}

.self-bottom {
  display: grid;
  gap: 14px;
}

.self-bottom .status {
  min-height: 20px;
  text-align: center;
}

.self-next-button {
  width: 100%;
  min-height: 64px;
  border: 0;
  border-radius: 7px;
  background: #333333;
  color: #ffffff;
  cursor: pointer;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0;
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.12);
}

.self-next-button:disabled {
  cursor: default;
  opacity: 0.38;
}

.self-utility-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.self-secondary-button {
  min-height: 38px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: #ffffff;
  color: #343434;
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
}

.self-secondary-button:disabled {
  cursor: default;
  opacity: 0.54;
}

.self-generation-panel {
  display: grid;
  gap: 8px;
}

.self-job-status {
  min-height: 18px;
  color: var(--quiet);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
  text-align: center;
}

.vault-view-stage {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: calc(100svh - 52px);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  gap: 34px;
  padding: 27px;
}

.vault-content,
.memo-detail-view,
.answer-content {
  width: min(100%, 720px);
  max-width: 100%;
  min-width: 0;
  margin-inline: auto;
}

.vault-content,
.memo-list-view,
.memo-detail-view,
.answer-content {
  display: grid;
  gap: 26px;
}

.study-deck-grid {
  display: grid;
  gap: 18px;
}

.study-deck-card {
  min-width: 0;
  display: grid;
  gap: 14px;
  border-bottom: 1px solid var(--line);
  padding: 0 0 20px;
}

.study-deck-card:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}

.study-deck-header {
  display: grid;
  gap: 7px;
}

.study-deck-title {
  margin: 0;
  color: var(--ink);
  font-size: 20px;
  font-weight: 850;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.study-deck-description {
  margin: 0;
  color: #444444;
  font-size: 14px;
  font-weight: 550;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.study-metric-row {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.study-metric {
  min-width: 0;
  display: grid;
  gap: 4px;
  border-radius: 7px;
  background: #f3f3f1;
  padding: 10px 12px;
}

.study-metric span {
  color: var(--muted);
  font-size: 11px;
  font-weight: 850;
}

.study-metric strong {
  color: var(--ink);
  font-size: 18px;
  font-weight: 850;
  line-height: 1;
}

.study-progress-track {
  height: 7px;
  overflow: hidden;
  border-radius: 999px;
  background: #e1e1df;
}

.study-progress-fill {
  display: block;
  width: 0%;
  height: 100%;
  border-radius: inherit;
  background: #292929;
}

.study-primary-button,
.study-secondary-button,
.study-choice-button {
  min-height: 46px;
  border-radius: 7px;
  cursor: pointer;
  font-size: 15px;
  font-weight: 850;
}

.study-primary-button {
  width: fit-content;
  border: 0;
  background: #242424;
  color: #ffffff;
  padding: 0 18px;
}

.study-secondary-button {
  width: fit-content;
  border: 1px solid var(--line-strong);
  background: #ffffff;
  color: #242424;
  padding: 0 16px;
}

.study-session-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.study-session-title {
  margin: 0;
  color: var(--ink);
  font-size: 18px;
  font-weight: 850;
  line-height: 1.35;
  text-align: right;
}

.study-card {
  min-width: 0;
  min-height: 280px;
  display: grid;
  gap: 22px;
  align-content: center;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fbfbfa;
  padding: 28px;
}

.study-lesson-panel {
  display: grid;
  gap: 10px;
}

.study-card-front {
  margin: 0;
  color: #111111;
  font-size: 30px;
  font-weight: 850;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.study-card-back {
  margin: 0;
  color: #252525;
  font-size: 18px;
  font-weight: 650;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.study-example-panel {
  display: grid;
  gap: 10px;
}

.study-example-block {
  display: grid;
  gap: 5px;
}

.study-example-label {
  color: var(--muted);
  font-size: 11px;
  font-weight: 850;
}

.study-example-code,
.study-example-output {
  margin: 0;
  overflow-x: auto;
  border-radius: 7px;
  padding: 14px;
  font: 13px/1.65 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  white-space: pre-wrap;
}

.study-example-code {
  background: #eeeeec;
  color: #1e1e1e;
}

.study-example-output {
  border: 1px solid var(--line);
  background: #ffffff;
  color: #444444;
}

.study-tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.study-tag {
  min-height: 25px;
  display: inline-grid;
  place-items: center;
  border-radius: 999px;
  background: #eeeeec;
  color: var(--muted);
  padding: 0 10px;
  font-size: 12px;
  font-weight: 850;
}

.study-card-actions,
.study-summary-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.study-choice-panel {
  display: grid;
  gap: 14px;
}

.study-question-type {
  width: fit-content;
  min-height: 25px;
  display: inline-grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #f3f3f1;
  color: #555555;
  padding: 0 10px;
  font-size: 12px;
  font-weight: 850;
}

.study-question {
  margin: 0;
  color: var(--ink);
  font-size: 17px;
  font-weight: 800;
  line-height: 1.55;
}

.study-question-code-block {
  display: grid;
  gap: 5px;
}

.study-research-panel,
.study-answer-docs-panel {
  min-width: 0;
  display: grid;
  gap: 10px;
}

.study-research-panel {
  border: 0;
  background: transparent;
  padding: 0;
}

.study-research-title {
  color: #333333;
  font-size: 12px;
  font-weight: 850;
  letter-spacing: 0;
}

.study-doc-link-list {
  min-width: 0;
  display: grid;
  gap: 8px;
}

.study-doc-link.url-preview {
  width: 100%;
  color: var(--ink);
  text-decoration: none;
}

.study-doc-link.url-preview:hover {
  border-color: #9f9f9b;
  background: #f7f7f5;
}

.study-choice-list {
  display: grid;
  gap: 10px;
}

.study-choice-button {
  border: 1px solid var(--line-strong);
  background: #ffffff;
  color: #242424;
  padding: 12px 14px;
  text-align: left;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.study-choice-button[disabled] {
  cursor: default;
}

.study-choice-static {
  display: block;
  cursor: default;
}

.study-choice-button[data-state="correct"] {
  border-color: rgba(63, 122, 84, 0.45);
  background: rgba(63, 122, 84, 0.09);
  color: var(--success);
}

.study-choice-button[data-state="wrong"] {
  border-color: rgba(180, 35, 58, 0.45);
  background: rgba(180, 35, 58, 0.08);
  color: var(--danger);
}

.study-result-panel {
  display: grid;
  gap: 8px;
  border-radius: 7px;
  background: #f3f3f1;
  padding: 14px;
}

.study-result-title {
  margin: 0;
  color: var(--ink);
  font-size: 16px;
  font-weight: 850;
  line-height: 1.4;
}

.study-result-detail {
  margin: 0;
  color: #444444;
  font-size: 14px;
  line-height: 1.6;
}

.study-summary-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.study-summary-item {
  display: grid;
  gap: 5px;
  border-radius: 7px;
  background: #f3f3f1;
  padding: 14px;
}

.study-summary-item span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 850;
}

.study-summary-item strong {
  color: var(--ink);
  font-size: 26px;
  font-weight: 850;
}

.view-section {
  min-width: 0;
  display: grid;
  gap: 14px;
  padding-block: 4px 20px;
  border-bottom: 1px solid var(--line);
}

.view-section:last-child {
  border-bottom: 0;
}

.view-section-header,
.memo-list-header,
.answer-section-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
}

.view-section h2,
.memo-list-header h2,
.answer-section-header h2 {
  margin: 0;
  color: var(--ink);
  font-size: 18px;
  font-weight: 850;
  letter-spacing: 0;
}

.view-section-header span,
.memo-list-header span,
.answer-section-header span {
  color: var(--muted);
  font-size: 13px;
  font-weight: 700;
}

.memo-filter-grid {
  display: grid;
  gap: 20px;
  min-width: 0;
}

.memo-date-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: end;
  gap: 12px;
  min-width: 0;
}

.memo-date-row > span {
  padding-bottom: 13px;
  color: var(--muted);
  font-size: 16px;
  font-weight: 700;
}

.memo-list {
  min-width: 0;
  display: grid;
}

.memo-row {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  display: grid;
  gap: 9px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: transparent;
  padding: 18px 0;
  color: var(--ink);
  cursor: pointer;
  font: inherit;
  text-align: left;
}

.memo-row:first-child {
  padding-top: 4px;
}

.memo-row-title {
  min-width: 0;
  max-width: 100%;
  font-size: 16px;
  font-weight: 850;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.memo-row-excerpt {
  min-width: 0;
  max-width: 100%;
  color: #454545;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.memo-row-meta,
.answer-log-meta {
  min-width: 0;
  max-width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 650;
}

.memo-row-meta-left,
.answer-log-meta-left {
  min-width: 0;
  flex: 1 1 auto;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  overflow: hidden;
}

.pill {
  display: inline-grid;
  place-items: center;
  min-height: 27px;
  border-radius: 7px;
  background: #eeeeec;
  color: #242424;
  padding: 0 10px;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}

.pill[data-tone="dark"] {
  background: #222222;
  color: #ffffff;
}

.memo-detail-back {
  width: fit-content;
  min-height: 38px;
  border: 0;
  background: transparent;
  color: var(--ink);
  cursor: pointer;
  font-size: 14px;
  font-weight: 800;
}

.memo-detail-title {
  margin: 0;
  color: #1d1d1f;
  font-size: 24px;
  font-weight: 850;
  line-height: 1.5;
}

.memo-detail-meta {
  display: grid;
  gap: 22px;
  color: #1f1f1f;
}

.memo-detail-meta span {
  display: block;
  margin-bottom: 8px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 800;
}

.memo-detail-meta a {
  color: var(--ink);
  overflow-wrap: anywhere;
  text-decoration-thickness: 1px;
  text-underline-offset: 4px;
}

.memo-detail-body {
  margin: 0;
  border-top: 1px solid var(--line);
  padding-top: 24px;
  color: #242424;
  font-size: 16px;
  font-weight: 500;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.memo-detail-actions {
  position: sticky;
  bottom: 0;
  display: grid;
  gap: 10px;
  margin-top: 16px;
  padding-block: 16px max(16px, env(safe-area-inset-bottom));
  background: linear-gradient(to top, #ffffff 76%, rgba(255, 255, 255, 0));
}

.memo-primary-button,
.memo-secondary-button {
  width: 100%;
  min-height: 56px;
  border-radius: 7px;
  cursor: pointer;
  font-size: 17px;
  font-weight: 850;
}

.memo-primary-button {
  border: 0;
  background: #242424;
  color: #ffffff;
}

.memo-secondary-button {
  border: 1px solid var(--line-strong);
  background: #ffffff;
  color: #242424;
}

.answer-summary-grid,
.summary-signal-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-bottom: 1px solid var(--line);
}

.answer-summary-item,
.summary-signal-card {
  display: grid;
  gap: 9px;
  border-right: 1px solid var(--line);
  padding: 0 22px 24px;
}

.answer-summary-item:first-child,
.summary-signal-card:first-child {
  padding-left: 0;
}

.answer-summary-item:last-child,
.summary-signal-card:last-child {
  border-right: 0;
}

.answer-summary-item span,
.summary-signal-card span {
  color: var(--muted);
  font-size: 13px;
  font-weight: 800;
}

.answer-summary-item strong {
  color: #111111;
  font-size: 28px;
  font-weight: 850;
  line-height: 1.1;
}

.answer-summary-item small {
  color: #333333;
  font-size: 15px;
  font-weight: 800;
  line-height: 1.45;
}

.summary-signal-card strong {
  color: #111111;
  font-size: 18px;
  font-weight: 850;
  line-height: 1.45;
}

.summary-signal-card small {
  color: #555555;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.55;
}

.profile-cluster-list {
  min-width: 0;
  display: grid;
  gap: 16px;
}

.profile-cluster {
  min-width: 0;
  display: grid;
  gap: 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 18px;
  background: #ffffff;
}

.profile-cluster-header {
  min-width: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.profile-cluster-title {
  min-width: 0;
  margin: 0;
  color: #171717;
  font-size: 18px;
  font-weight: 850;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.profile-cluster-confidence {
  flex: 0 0 auto;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  padding: 5px 9px;
  color: #444444;
  font-size: 12px;
  font-weight: 800;
  line-height: 1;
}

.profile-cluster-reading {
  min-width: 0;
  margin: 0;
  color: #333333;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.trait-radar {
  min-width: 0;
  display: grid;
  gap: 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 16px;
  background: #ffffff;
  overflow-x: clip;
}

.trait-radar[hidden] {
  display: none !important;
}

.trait-radar-figure {
  width: min(100%, 430px);
  min-width: 0;
  aspect-ratio: 1;
  margin-inline: auto;
}

.trait-radar-figure svg {
  display: block;
  width: 100%;
  height: 100%;
}

.trait-radar-grid {
  fill: none;
  stroke: #ddddda;
  stroke-width: 1;
}

.trait-radar-grid[data-level="50"] {
  stroke: #a9a9a5;
  stroke-dasharray: 3 3;
}

.trait-radar-axis {
  stroke: #e4e4e1;
  stroke-width: 1;
}

.trait-radar-area {
  fill: rgba(36, 36, 36, 0.14);
  stroke: #242424;
  stroke-width: 2;
  stroke-linejoin: round;
}

.trait-radar-point {
  fill: #ffffff;
  stroke: #242424;
  stroke-width: 2;
}

.trait-radar-point[data-coverage="thin"] {
  fill: #f4f4f2;
  stroke: #999995;
}

.trait-radar-label {
  fill: #242424;
  font-size: 9px;
  font-weight: 850;
  letter-spacing: 0;
}

.trait-radar-label tspan:last-child {
  fill: #777773;
  font-size: 8px;
  font-weight: 800;
}

.trait-cluster[data-coverage="thin"] {
  border-style: dashed;
}

.trait-coverage-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  color: #555555;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.45;
}

.cluster-scale {
  position: relative;
  height: 18px;
  display: block;
}

.cluster-scale::before {
  content: "";
  position: absolute;
  inset: 7px 0;
  background: linear-gradient(90deg, #eeeeec 0%, #cfcfcd 50%, #242424 100%);
}

.cluster-scale::after {
  content: "";
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 50%;
  width: 1px;
  background: rgba(0, 0, 0, 0.24);
}

.cluster-scale-marker {
  position: absolute;
  top: 0;
  width: 12px;
  height: 18px;
  border: 2px solid #111111;
  border-radius: 999px;
  background: #ffffff;
  transform: translateX(-50%);
}

.cluster-scale-marker[data-position="0"] { left: 0%; }
.cluster-scale-marker[data-position="5"] { left: 5%; }
.cluster-scale-marker[data-position="10"] { left: 10%; }
.cluster-scale-marker[data-position="15"] { left: 15%; }
.cluster-scale-marker[data-position="20"] { left: 20%; }
.cluster-scale-marker[data-position="25"] { left: 25%; }
.cluster-scale-marker[data-position="30"] { left: 30%; }
.cluster-scale-marker[data-position="35"] { left: 35%; }
.cluster-scale-marker[data-position="40"] { left: 40%; }
.cluster-scale-marker[data-position="45"] { left: 45%; }
.cluster-scale-marker[data-position="50"] { left: 50%; }
.cluster-scale-marker[data-position="55"] { left: 55%; }
.cluster-scale-marker[data-position="60"] { left: 60%; }
.cluster-scale-marker[data-position="65"] { left: 65%; }
.cluster-scale-marker[data-position="70"] { left: 70%; }
.cluster-scale-marker[data-position="75"] { left: 75%; }
.cluster-scale-marker[data-position="80"] { left: 80%; }
.cluster-scale-marker[data-position="85"] { left: 85%; }
.cluster-scale-marker[data-position="90"] { left: 90%; }
.cluster-scale-marker[data-position="95"] { left: 95%; }
.cluster-scale-marker[data-position="100"] { left: 100%; }

.cluster-scale-labels {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: start;
  gap: 8px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 800;
}

.cluster-scale-labels span {
  min-width: 0;
  line-height: 1.45;
}

.cluster-scale-labels span:first-child {
  justify-self: start;
  text-align: left;
}

.cluster-scale-labels span:nth-child(2) {
  justify-self: center;
  text-align: center;
}

.cluster-scale-labels span:last-child {
  justify-self: end;
  text-align: right;
}

.cluster-answer-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cluster-answer-dot {
  width: 18px;
  height: 18px;
  border: 2px solid #242424;
  border-radius: 50%;
  background: #ffffff;
}

.cluster-answer-dot[data-score="2"],
.cluster-answer-dot[data-score="1"] {
  background: #242424;
}

.cluster-answer-dot[data-score="0"] {
  background: #cfcfcd;
}

.cluster-answer-dot[data-score="-1"],
.cluster-answer-dot[data-score="-2"] {
  border-color: #a2a2a0;
}

.cluster-evidence {
  border-top: 1px solid var(--line);
  padding-top: 2px;
}

.cluster-evidence summary {
  cursor: pointer;
  color: #222222;
  font-size: 13px;
  font-weight: 850;
}

.cluster-evidence-list {
  display: grid;
  gap: 10px;
  margin-top: 12px;
}

.cluster-evidence-row {
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  border-top: 1px solid var(--line);
  padding-top: 10px;
  color: #333333;
  font-size: 13px;
  font-weight: 650;
  line-height: 1.55;
}

.cluster-evidence-row strong {
  min-width: 0;
  color: #151515;
  font-size: 12px;
  font-weight: 850;
  overflow-wrap: anywhere;
}

.cluster-evidence-answer {
  min-width: 0;
  display: grid;
  justify-items: end;
  gap: 2px;
}

.cluster-evidence-answer small {
  min-width: 0;
  color: #6b6b68;
  font-size: 11px;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.answer-distribution {
  min-width: 0;
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  align-items: center;
  gap: 32px;
}

.answer-donut {
  position: relative;
  width: min(198px, 100%);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: transparent;
}

.answer-donut::before {
  content: attr(data-center);
  position: absolute;
  inset: 55px;
  width: 88px;
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #ffffff;
  color: #111111;
  font-size: 15px;
  font-weight: 850;
  white-space: pre-line;
  text-align: center;
}

.answer-donut svg {
  width: min(198px, 100%);
  height: auto;
  aspect-ratio: 1;
  transform: rotate(-90deg);
}

.answer-legend {
  min-width: 0;
  display: grid;
  gap: 14px;
}

.answer-legend-row {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  color: #242424;
  font-size: 15px;
  font-weight: 700;
}

.answer-swatch {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  background: #eeeeec;
}

.answer-swatch[data-answer="A2"] {
  background: #262626;
}

.answer-swatch[data-answer="A1"] {
  background: #8f8f8d;
}

.answer-swatch[data-answer="N0"] {
  background: #c4c4c2;
}

.answer-swatch[data-answer="B1"] {
  background: #d8d8d6;
}

.answer-swatch[data-answer="B2"] {
  background: #eeeeec;
}

.axis-list,
.profile-cluster-list,
.answer-log-list,
.insight-list {
  display: grid;
  gap: 14px;
}

.axis-row {
  display: grid;
  grid-template-columns: minmax(130px, 210px) 30px minmax(150px, 1fr);
  align-items: center;
  gap: 16px;
}

.axis-name {
  color: #242424;
  font-size: 14px;
  font-weight: 750;
  line-height: 1.45;
}

.axis-count {
  color: var(--muted);
  font-size: 13px;
  font-weight: 750;
  text-align: right;
}

.axis-bar {
  height: 14px;
  display: block;
  overflow: hidden;
  border-radius: 0;
  background: #ededeb;
}

.answer-log-row {
  min-width: 0;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  border-bottom: 1px solid var(--line);
  padding: 11px 0;
  color: #242424;
  font-size: 14px;
  font-weight: 650;
}

.answer-log-row .pill {
  max-width: min(34vw, 180px);
  overflow: hidden;
  text-overflow: ellipsis;
}

.answer-log-question {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.insight-list {
  margin: 0;
  padding-left: 20px;
  color: #242424;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.75;
}

.empty-state {
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 22px;
  color: var(--muted);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.65;
}

.action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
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

@media (max-width: 820px) {
  body {
    background: #ffffff;
    height: 100svh;
    overflow: hidden;
  }

  body.self-body {
    width: 100%;
    height: auto;
    min-height: 100svh;
    overflow-x: clip;
    overflow-y: auto;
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
    grid-template-rows: auto minmax(180px, 1fr);
    grid-auto-rows: auto;
    padding: max(18px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
    overflow-y: auto;
  }

  .self-screen {
    width: 100%;
    max-width: 100%;
    height: 100svh;
    min-height: 0;
    display: block;
    padding: 0;
    overflow-x: clip;
    overflow-y: hidden;
  }

  #memos-app.self-screen,
  #answers-app.self-screen {
    width: 100%;
    max-width: 100%;
    height: auto;
    min-height: 100svh;
    overflow-x: clip;
    overflow-y: visible;
  }

  #study-app.self-screen {
    width: 100%;
    max-width: 100%;
    height: auto;
    min-height: 100svh;
    overflow-x: clip;
    overflow-y: visible;
  }

  textarea {
    height: 100%;
    min-height: 0;
    font-size: 17px;
  }

  .segments {
    width: 100%;
  }

  .url-preview {
    width: 100%;
  }

  .composer-footer {
    border-top: 0;
    padding-top: 0;
  }

  .status {
    text-align: left;
  }

  .topbar-actions {
    flex-wrap: wrap;
    justify-content: flex-end;
  }

  .mode-switch-link {
    min-width: 0;
  }

  .composer-topbar .mode-switch,
  .self-topbar .mode-switch {
    width: clamp(230px, 72vw, 280px);
  }

  .composer-topbar .mode-switch {
    flex: 0 0 clamp(230px, 72vw, 280px);
  }

  .self-stage {
    height: 100svh;
    min-height: 0;
    grid-template-rows: auto auto minmax(180px, 1fr) auto;
    gap: 22px;
    padding: max(18px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
    overflow-y: auto;
  }

  .vault-view-stage {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    min-height: 100svh;
    gap: 28px;
    padding: max(18px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
  }

  .study-metric-row,
  .study-choice-list,
  .study-summary-list {
    grid-template-columns: 1fr;
  }

  .study-session-header {
    align-items: stretch;
    flex-direction: column;
  }

  .study-session-title {
    text-align: left;
  }

  .study-card {
    min-height: 260px;
    padding: 22px;
  }

  .study-card-front {
    font-size: 25px;
  }

  .memo-date-row {
    gap: 8px;
  }

  .answer-summary-grid,
  .summary-signal-grid {
    grid-template-columns: 1fr;
    border-bottom: 0;
  }

  .answer-summary-item,
  .summary-signal-card {
    border-right: 0;
    border-bottom: 1px solid var(--line);
    padding: 0 0 18px;
  }

  .profile-cluster {
    padding: 16px;
  }

  .profile-cluster-header {
    display: grid;
    gap: 10px;
  }

  .profile-cluster-confidence {
    justify-self: start;
  }

  .cluster-evidence-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .cluster-evidence-answer {
    justify-items: start;
  }

  .answer-distribution {
    grid-template-columns: 1fr;
    justify-items: center;
    gap: 22px;
  }

  .answer-legend {
    width: 100%;
  }

  .axis-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  .axis-count {
    text-align: left;
  }

  .answer-log-row {
    grid-template-columns: auto minmax(0, 1fr) auto;
  }

  .answer-log-row time {
    display: none;
  }

  .self-question-panel {
    gap: 36px;
  }

  .self-question-text {
    font-size: 24px;
  }

  .self-scale {
    column-gap: 14px;
  }

  .self-scale-circle[data-size="large"] {
    width: 58px;
    height: 58px;
  }

  .self-scale-circle[data-size="medium"] {
    width: 44px;
    height: 44px;
  }

  .self-scale-circle[data-size="small"] {
    width: 30px;
    height: 30px;
  }

  .self-scale-circle::after {
    inset: 7px;
  }

  .self-scale-labels {
    gap: 10px;
    margin-top: 30px;
  }

  .self-scale-label strong {
    font-size: 16px;
  }

  .self-scale-label small {
    font-size: 11px;
  }

  .self-next-button {
    min-height: 62px;
  }
}

@media (max-width: 380px) {
  .self-stage {
    padding: max(18px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
  }

  .self-question-text {
    font-size: 22px;
  }

  .self-scale {
    column-gap: 8px;
  }

  .self-scale-circle[data-size="large"] {
    width: 52px;
    height: 52px;
  }

  .self-scale-circle[data-size="medium"] {
    width: 40px;
    height: 40px;
  }

  .self-scale-circle[data-size="small"] {
    width: 28px;
    height: 28px;
  }

  .self-scale-labels {
    gap: 8px;
  }

  .self-scale-label strong {
    font-size: 15px;
  }

  .self-scale-label small {
    font-size: 10px;
  }
}`;

const PAGE_JS = `const form = document.getElementById("capture-form");
const statusEl = document.getElementById("status");
const submit = document.getElementById("submit");
const clearText = document.getElementById("clear-text");
const installDiagnostics = document.getElementById("install-diagnostics");
const installButton = document.getElementById("install-app");
const titleInput = document.getElementById("title");
const urlInput = document.getElementById("url");
const textInput = document.getElementById("text");
const metadataPanel = document.getElementById("metadata-panel");
const routeNonceInput = document.getElementById("route-nonce");
const targetInputs = Array.from(document.querySelectorAll('input[name="target_mode"]'));
const workspace = document.querySelector(".workspace");
const targetLabel = document.getElementById("target-label");
const textCount = document.getElementById("text-count");
const preview = document.getElementById("url-preview");
const previewTitle = document.getElementById("preview-title");
const previewHost = document.getElementById("preview-host");
const params = new URLSearchParams(window.location.search);
const isAndroidEmbed = form.dataset.androidEmbed === "true";
let isSubmitting = false;
let installPrompt = null;
let installPromptSeen = false;
let restoredShareId = "";
const INSTALL_DIAGNOSTIC_TIMEOUT_MS = 4000;

if (!isAndroidEmbed) {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js")
      .then((registration) => {
        logInstallDiagnostics("service-worker-registered", {
          serviceWorkerRegistration: describeServiceWorkerRegistration(registration),
        });
      })
      .catch((error) => {
        logInstallDiagnostics("service-worker-register-failed", {
          error: publicClientError(error),
        });
      });
  } else {
    logInstallDiagnostics("service-worker-unsupported");
  }
}

function isStandaloneDisplay() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function updateInstallButton() {
  if (!installButton) {
    return;
  }
  installButton.hidden = !installPrompt || isStandaloneDisplay();
  installButton.disabled = !installPrompt || isStandaloneDisplay();
}

window.addEventListener("beforeinstallprompt", (event) => {
  if (!installButton) {
    return;
  }
  event.preventDefault();
  installPrompt = event;
  installPromptSeen = true;
  console.info("capture install event", {
    type: "beforeinstallprompt",
    platforms: event.platforms || [],
    userAgent: navigator.userAgent,
  });
  updateInstallButton();
});

window.addEventListener("appinstalled", () => {
  if (!installButton) {
    return;
  }
  installPrompt = null;
  installButton.hidden = true;
  installButton.disabled = true;
  statusEl.dataset.state = "";
  statusEl.textContent = "インストールしました";
  console.info("capture install event", {
    type: "appinstalled",
    userAgent: navigator.userAgent,
  });
});

installButton?.addEventListener("click", async () => {
  if (isStandaloneDisplay()) {
    installButton.hidden = true;
    return;
  }
  if (!installPrompt) {
    await showInstallDiagnostics("install-click-without-prompt");
    return;
  }

  const promptEvent = installPrompt;
  installPrompt = null;
  installButton.disabled = true;
  try {
    const choice = await promptEvent.prompt();
    if (choice.outcome === "accepted") {
      statusEl.dataset.state = "";
      statusEl.textContent = "インストールを開始しました";
      installButton.hidden = true;
    } else {
      statusEl.dataset.state = "warning";
      statusEl.textContent = "インストールはキャンセルされました";
      updateInstallButton();
    }
  } catch (_error) {
    statusEl.dataset.state = "error";
    statusEl.textContent = "インストールを開始できませんでした";
    updateInstallButton();
  }
});

updateInstallButton();

installDiagnostics?.addEventListener("click", () => {
  showInstallDiagnostics("manual");
});

window.addEventListener("load", () => {
  if (isAndroidEmbed) {
    return;
  }
  window.setTimeout(() => {
    logInstallDiagnostics("load");
  }, 1000);
});

function publicClientError(error) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
    };
  }
  return {
    name: "Error",
    message: String(error),
  };
}

function describeServiceWorkerRegistration(registration) {
  return {
    scope: registration.scope,
    active: registration.active ? registration.active.state : "",
    installing: registration.installing ? registration.installing.state : "",
    waiting: registration.waiting ? registration.waiting.state : "",
  };
}

function withTimeout(promise, timeoutMs, label) {
  return new Promise((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      reject(new Error(label + " timed out"));
    }, timeoutMs);
    promise.then((value) => {
      window.clearTimeout(timeoutId);
      resolve(value);
    }, (error) => {
      window.clearTimeout(timeoutId);
      reject(error);
    });
  });
}

async function logInstallDiagnostics(trigger, extra = {}) {
  try {
    const diagnostics = await collectInstallDiagnostics(trigger);
    console.info("capture install diagnostics", { ...diagnostics, ...extra });
  } catch (error) {
    console.error("capture install diagnostics failed", publicClientError(error));
  }
}

async function showInstallDiagnostics(trigger) {
  installDiagnostics.disabled = true;
  statusEl.dataset.state = "";
  statusEl.textContent = "PWA診断中...";
  try {
    const diagnostics = await collectInstallDiagnostics(trigger);
    const summary = summarizeInstallDiagnostics(diagnostics);
    statusEl.dataset.state = summary.state;
    statusEl.textContent = summary.text;
    console.info("capture install diagnostics", diagnostics);
  } catch (error) {
    const publicError = publicClientError(error);
    statusEl.dataset.state = "error";
    statusEl.textContent = "PWA診断に失敗しました: " + publicError.message;
    console.error("capture install diagnostics failed", publicError);
  } finally {
    installDiagnostics.disabled = false;
  }
}

async function collectInstallDiagnostics(trigger) {
  const manifest = await inspectManifest();
  const icons = manifest.manifest ? await inspectManifestIcons(manifest.manifest) : {
    ok: false,
    checks: [],
    error: "manifest を取得できませんでした",
  };
  const serviceWorker = await inspectServiceWorker();
  return {
    trigger,
    checkedAt: new Date().toISOString(),
    userAgent: navigator.userAgent,
    secureContext: window.isSecureContext === true,
    standalone: isStandaloneDisplay(),
    beforeInstallPromptSeen: installPromptSeen,
    hasInstallPrompt: Boolean(installPrompt),
    manifest,
    icons,
    serviceWorker,
  };
}

async function inspectManifest() {
  try {
    const response = await withTimeout(fetch("/manifest.webmanifest", {
      cache: "no-store",
      credentials: "include",
    }), INSTALL_DIAGNOSTIC_TIMEOUT_MS, "manifest fetch");
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        contentType: response.headers.get("content-type") || "",
        checks: [],
        error: "manifest HTTP " + response.status,
      };
    }
    const manifest = await response.json();
    const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
    const checks = [
      { name: "name", ok: Boolean(manifest.short_name || manifest.name) },
      { name: "start_url", ok: Boolean(manifest.start_url) },
      { name: "display", ok: ["fullscreen", "standalone", "minimal-ui", "window-controls-overlay"].includes(manifest.display) },
      { name: "prefer_related_applications", ok: manifest.prefer_related_applications !== true },
      { name: "icon 192x192", ok: hasManifestIconSize(icons, "192x192") },
      { name: "icon 512x512", ok: hasManifestIconSize(icons, "512x512") },
    ];
    return {
      ok: checks.every((check) => check.ok),
      status: response.status,
      contentType: response.headers.get("content-type") || "",
      manifest,
      checks,
    };
  } catch (error) {
    return {
      ok: false,
      checks: [],
      error: publicClientError(error).message,
    };
  }
}

function hasManifestIconSize(icons, size) {
  return icons.some((icon) => String(icon.sizes || "").split(/\\s+/).includes(size));
}

async function inspectManifestIcons(manifest) {
  const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
  const checks = [];
  for (const size of ["192x192", "512x512"]) {
    const icon = icons.find((item) => String(item.sizes || "").split(/\\s+/).includes(size));
    if (!icon) {
      checks.push({ size, ok: false, error: "manifest icon missing" });
      continue;
    }
    checks.push(await inspectIcon(icon, size));
  }
  return {
    ok: checks.every((check) => check.ok),
    checks,
  };
}

async function inspectIcon(icon, expectedSize) {
  try {
    const response = await withTimeout(fetch(icon.src, {
      cache: "no-store",
      credentials: "include",
    }), INSTALL_DIAGNOSTIC_TIMEOUT_MS, "icon fetch " + expectedSize);
    if (!response.ok) {
      return {
        size: expectedSize,
        src: icon.src,
        ok: false,
        status: response.status,
        error: "icon HTTP " + response.status,
      };
    }
    const blob = await response.blob();
    const decoded = await withTimeout(readPngDimensions(blob), INSTALL_DIAGNOSTIC_TIMEOUT_MS, "icon decode " + expectedSize);
    const [widthText, heightText] = expectedSize.split("x");
    const expectedWidth = Number(widthText);
    const expectedHeight = Number(heightText);
    return {
      size: expectedSize,
      src: icon.src,
      ok: decoded.width >= expectedWidth && decoded.height >= expectedHeight,
      status: response.status,
      contentType: response.headers.get("content-type") || "",
      width: decoded.width,
      height: decoded.height,
      bitDepth: decoded.bitDepth,
      colorType: decoded.colorType,
    };
  } catch (error) {
    return {
      size: expectedSize,
      src: icon.src,
      ok: false,
      error: publicClientError(error).message,
    };
  }
}

async function readPngDimensions(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 26 || !signature.every((value, index) => bytes[index] === value)) {
    throw new Error("icon is not PNG");
  }
  return {
    width: readUint32(bytes, 16),
    height: readUint32(bytes, 20),
    bitDepth: bytes[24],
    colorType: bytes[25],
  };
}

function readUint32(bytes, offset) {
  return (
    bytes[offset] * 16777216 +
    bytes[offset + 1] * 65536 +
    bytes[offset + 2] * 256 +
    bytes[offset + 3]
  );
}

async function inspectServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return {
      ok: false,
      error: "service worker unsupported",
    };
  }
  try {
    const registration = await withTimeout(navigator.serviceWorker.ready, INSTALL_DIAGNOSTIC_TIMEOUT_MS, "service worker ready");
    return {
      ok: Boolean(registration.active || registration.waiting || registration.installing),
      controller: Boolean(navigator.serviceWorker.controller),
      ...describeServiceWorkerRegistration(registration),
    };
  } catch (error) {
    return {
      ok: false,
      error: publicClientError(error).message,
    };
  }
}

function summarizeInstallDiagnostics(diagnostics) {
  const blockers = [];
  if (!diagnostics.secureContext) {
    blockers.push("secure context ではありません");
  }
  if (!diagnostics.manifest.ok) {
    blockers.push("manifest: " + formatDiagnosticFailure(diagnostics.manifest));
  }
  if (!diagnostics.icons.ok) {
    blockers.push("icons: " + formatDiagnosticFailure(diagnostics.icons));
  }
  if (!diagnostics.serviceWorker.ok) {
    blockers.push("Service Worker: " + formatDiagnosticFailure(diagnostics.serviceWorker));
  }
  if (blockers.length) {
    return {
      state: "error",
      text: "PWA診断: " + blockers.join(" / "),
    };
  }
  if (diagnostics.standalone) {
    return {
      state: "",
      text: "PWA診断: standalone 起動中です",
    };
  }
  if (diagnostics.hasInstallPrompt) {
    return {
      state: "",
      text: "PWA診断: インストール可能です。インストールを押してください",
    };
  }
  return {
    state: "warning",
    text: "PWA診断: manifest, icons, Service Worker は取得OK。Chrome の beforeinstallprompt は未発火です。公式条件のタップと30秒滞在を満たした後に再診断してください",
  };
}

function formatDiagnosticFailure(section) {
  if (section.error) {
    return section.error;
  }
  const failedChecks = (section.checks || [])
    .filter((check) => !check.ok)
    .map((check) => check.name || check.size || check.src || check.error || "unknown");
  return failedChecks.length ? failedChecks.join(", ") : "unknown";
}

function openShareDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("career-vault-capture", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("shares", { keyPath: "share_id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readShare(shareId) {
  const db = await openShareDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("shares", "readonly");
    const request = tx.objectStore("shares").get(shareId);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

async function deleteShare(shareId) {
  const db = await openShareDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("shares", "readwrite");
    tx.objectStore("shares").delete(shareId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function restoreShare() {
  const shareId = params.get("share_id");
  if (!shareId) {
    return;
  }
  restoredShareId = shareId;
  try {
    const stored = await readShare(shareId);
    if (!stored || Number(stored.expires_at) < Date.now()) {
      statusEl.dataset.state = "error";
      statusEl.textContent = "共有内容を復元できませんでした";
      return;
    }
    titleInput.value = stored.title || "";
    textInput.value = stored.text || "";
    urlInput.value = stored.url || "";
    metadataPanel.open = Boolean(titleInput.value || urlInput.value);
    updateInterface();
  } catch (_error) {
    statusEl.dataset.state = "error";
    statusEl.textContent = "共有内容を復元できませんでした";
  }
}

function detectedUrl() {
  if (urlInput.value.trim()) {
    return urlInput.value.trim();
  }
  const match = textInput.value.match(/https?:\\/\\/[^\\s<>"')\\]]+/i);
  return match ? match[0] : "";
}

function selectedMode() {
  const selected = targetInputs.find((input) => input.checked);
  return selected ? selected.value : "auto";
}

function resolvedTarget() {
  const mode = selectedMode();
  if (mode === "journal" || mode === "knowledge") {
    return mode;
  }
  return detectedUrl() ? "knowledge" : "journal";
}

function formatHost(value) {
  try {
    return new URL(value).hostname;
  } catch (_error) {
    return "URL";
  }
}

function updateInterface() {
  const target = resolvedTarget();
  const url = detectedUrl();
  const hasInput = Boolean(textInput.value.trim() || url || titleInput.value.trim());
  const hasCaptureContent = Boolean(textInput.value.trim() || url);
  workspace.dataset.target = target;
  targetLabel.textContent = target === "knowledge" ? "04_knowledge/inbox" : "03_journal/inbox";
  textCount.textContent = textInput.value.length + " / ${MAX_TEXT_LENGTH}";
  clearText.disabled = !hasInput || isSubmitting;
  submit.disabled = !hasCaptureContent || isSubmitting;
  preview.hidden = !url;
  if (url) {
    previewTitle.textContent = target === "knowledge" ? "URLとして保存" : "メモとして保存";
    previewHost.textContent = formatHost(url);
  }
}

for (const input of targetInputs) {
  input.addEventListener("change", updateInterface);
}
titleInput.addEventListener("input", updateInterface);
urlInput.addEventListener("input", updateInterface);
textInput.addEventListener("input", updateInterface);
clearText.addEventListener("click", () => {
  titleInput.value = "";
  urlInput.value = "";
  textInput.value = "";
  metadataPanel.open = false;
  statusEl.dataset.state = "";
  statusEl.textContent = "";
  textInput.focus();
  updateInterface();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const target = resolvedTarget();
  const requestStartedAt = performance.now();
  statusEl.dataset.state = "";
  statusEl.textContent = "保存中...";
  isSubmitting = true;
  updateInterface();

  try {
    const { result } = await submitCapture({
      text: textInput.value,
      url: urlInput.value,
      title: titleInput.value,
      target,
    });

    const elapsedMs = Math.round(performance.now() - requestStartedAt);
    let cleanupWarning = "";
    if (restoredShareId) {
      try {
        await deleteShare(restoredShareId);
        restoredShareId = "";
      } catch (cleanupError) {
        cleanupWarning = " / 共有一時データの削除に失敗しました";
      }
    }
    if (cleanupWarning) {
      statusEl.dataset.state = "warning";
    }
    statusEl.textContent = "保存しました: " + result.path + " (" + elapsedMs + "ms)" + cleanupWarning;
    titleInput.value = "";
    urlInput.value = "";
    textInput.value = "";
    metadataPanel.open = false;
    routeNonceInput.value = "";
    updateInterface();
  } catch (error) {
    statusEl.dataset.state = "error";
    statusEl.textContent = error instanceof Error ? error.message : "保存に失敗しました";
  } finally {
    isSubmitting = false;
    updateInterface();
  }
});

class CaptureRequestError extends Error {
  constructor(message, status, authRequired = false) {
    super(message);
    this.name = "CaptureRequestError";
    this.status = status;
    this.authRequired = authRequired;
  }
}

async function submitCapture(payload) {
  const body = JSON.stringify({
    ...payload,
    routeNonce: routeNonceInput.value,
  });
  if (new TextEncoder().encode(body).byteLength > ${MAX_BODY_BYTES}) {
    throw new CaptureRequestError("Captureの入力全体が大きすぎます", 413);
  }
  const response = await fetch("/api/capture", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-Capture-Request": "1",
    },
    body,
  });
  const contentType = response.headers.get("content-type") || "";
  if (response.redirected || !contentType.includes("application/json")) {
    throw new CaptureRequestError("Cloudflare Access の認証が必要です", response.status, true);
  }
  let result;
  try {
    result = await response.json();
  } catch (_error) {
    throw new CaptureRequestError("Capture の応答が正しいJSONではありません", response.status);
  }
  if (!response.ok) {
    const message = result.error || "Capture failed";
    const authRequired = (response.status === 401 || response.status === 403) && /Cloudflare Access token/i.test(message);
    throw new CaptureRequestError(message, response.status, authRequired);
  }
  return { result, status: response.status };
}

function postAndroidMessage(message) {
  try {
    const bridge = window.CaptureAndroid;
    if (!bridge || typeof bridge.postMessage !== "function") {
      return false;
    }
    bridge.postMessage(JSON.stringify(message));
    return true;
  } catch (_error) {
    return false;
  }
}

function androidCaptureMessage(data) {
  let message = data;
  if (typeof message === "string") {
    try {
      message = JSON.parse(message);
    } catch (_error) {
      throw new CaptureRequestError("Androidメッセージは正しいJSONである必要があります", 400);
    }
  }
  if (!message || typeof message !== "object" || Array.isArray(message) || message.v !== 1 || message.type !== "capture.submit") {
    throw new CaptureRequestError("Androidメッセージの形式が正しくありません", 400);
  }
  if (typeof message.requestId !== "string" || !message.requestId.trim() || message.requestId.length > 128) {
    throw new CaptureRequestError("requestIdが正しくありません", 400);
  }
  const payload = message.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new CaptureRequestError("payloadが正しくありません", 400);
  }
  for (const field of ["title", "text", "url", "target"]) {
    if (typeof payload[field] !== "string") {
      throw new CaptureRequestError(field + "は文字列である必要があります", 400);
    }
  }
  if (payload.title.length > ${MAX_TITLE_LENGTH} || payload.text.length > ${MAX_TEXT_LENGTH} || payload.url.length > ${MAX_URL_LENGTH}) {
    throw new CaptureRequestError("Captureの入力が長すぎます", 400);
  }
  if (!["auto", "journal", "knowledge"].includes(payload.target)) {
    throw new CaptureRequestError("targetが正しくありません", 400);
  }
  const target = payload.target === "auto"
    ? (/https?:\\/\\/[^\\s<>"')\\]]+/i.test(payload.url) || /https?:\\/\\/[^\\s<>"')\\]]+/i.test(payload.text) ? "knowledge" : "journal")
    : payload.target;
  return {
    requestId: message.requestId,
    payload: {
      title: payload.title,
      text: payload.text,
      url: payload.url,
      target,
    },
  };
}

async function handleAndroidMessage(event) {
  let requestId = "";
  try {
    const message = androidCaptureMessage(event.data);
    requestId = message.requestId;
    const { result, status } = await submitCapture(message.payload);
    const delivered = postAndroidMessage({
      v: 1,
      type: "capture.result",
      requestId,
      ok: true,
      path: result.path || "",
      source: result.source || "",
      status,
      message: "保存しました",
    });
    if (delivered) {
      window.setTimeout(() => window.location.reload(), 0);
    }
  } catch (error) {
    const status = error instanceof CaptureRequestError ? error.status : 0;
    const message = error instanceof Error ? error.message : "保存に失敗しました";
    if (error instanceof CaptureRequestError && error.authRequired) {
      postAndroidMessage({ v: 1, type: "auth.required", requestId, ok: false, path: "", source: "", status, message });
      return;
    }
    postAndroidMessage({ v: 1, type: "capture.result", requestId, ok: false, path: "", source: "", status, message });
  }
}

if (isAndroidEmbed && window.CaptureAndroid && typeof window.CaptureAndroid.postMessage === "function") {
  window.CaptureAndroid.onmessage = handleAndroidMessage;
  postAndroidMessage({ v: 1, type: "ready" });
}

updateInterface();
restoreShare();`;

const SELF_UNDERSTANDING_JS = `const app = document.getElementById("self-understanding-app");
const questionText = document.getElementById("question-text");
const questionMeta = document.getElementById("question-meta");
const progressLabel = document.getElementById("progress-label");
const progressFill = document.getElementById("progress-fill");
const answerForm = document.getElementById("answer-form");
const answerInputs = Array.from(document.querySelectorAll('input[name="answer"]'));
const submitAnswer = document.getElementById("submit-answer");
const requestGeneration = document.getElementById("request-generation");
const enableNotifications = document.getElementById("enable-notifications");
const jobStatus = document.getElementById("job-status");
const statusEl = document.getElementById("self-status");
const selfStage = document.querySelector(".self-stage");
const isAndroidEmbed = new URLSearchParams(window.location.search).get("embed") === "1";
let currentQuestion = null;
let currentJobId = "";
let jobPollTimer = 0;
let isSubmittingAnswer = false;

function syncEmbeddedViewportHeight() {
  if (!isAndroidEmbed) {
    return;
  }
  const height = Math.max(1, window.innerHeight) + "px";
  for (const element of [document.documentElement, document.body, app, selfStage]) {
    element.style.height = height;
    element.style.minHeight = height;
  }
  window.requestAnimationFrame(() => {
    const repaintHeight = Math.max(1, window.innerHeight - 1) + "px";
    for (const element of [document.documentElement, document.body, app, selfStage]) {
      element.style.height = repaintHeight;
      element.style.minHeight = repaintHeight;
    }
    window.requestAnimationFrame(() => {
      const currentHeight = Math.max(1, window.innerHeight) + "px";
      for (const element of [document.documentElement, document.body, app, selfStage]) {
        element.style.height = currentHeight;
        element.style.minHeight = currentHeight;
      }
    });
  });
}

if (isAndroidEmbed) {
  syncEmbeddedViewportHeight();
  window.addEventListener("resize", syncEmbeddedViewportHeight);
}

function setStatus(text, state = "") {
  statusEl.dataset.state = state;
  statusEl.textContent = text;
}

async function fetchJsonResult(path, options = {}) {
  const startedAt = performance.now();
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Capture-Request": "1",
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  const timing = responseTiming(response, startedAt);
  if (!response.ok) {
    throw new Error(body.error || "Request failed");
  }
  return { body, timing };
}

async function fetchJson(path, options = {}) {
  const result = await fetchJsonResult(path, options);
  return result.body;
}

function responseTiming(response, startedAt) {
  return {
    totalMs: performance.now() - startedAt,
    serverMs: serverTimingTotal(response.headers.get("Server-Timing") || ""),
  };
}

function serverTimingTotal(header) {
  const match = header.match(/(?:^|,\\s*)total;dur=([0-9.]+)/);
  return match ? Number(match[1]) : 0;
}

function timingStatus(message, timing) {
  if (!timing) {
    return message;
  }
  const total = Math.round(timing.totalMs);
  const server = Math.round(timing.serverMs);
  return server > 0
    ? message + "（通信 " + total + "ms / サーバー " + server + "ms）"
    : message + "（通信 " + total + "ms）";
}

async function loadQuestionState() {
  const result = await fetchJsonResult("/api/self-understanding/questions", { method: "GET", headers: {} });
  renderQuestionState(result.body);
  return result.timing;
}

function renderQuestionState(state) {
  currentQuestion = state.question;
  if (!currentQuestion) {
    questionText.textContent = "未回答の質問がありません。";
    questionMeta.textContent = "質問を追加すると再開できます";
    app.dataset.empty = "true";
  } else {
    questionText.textContent = currentQuestion.questionText;
    questionMeta.textContent = currentQuestion.id + " / " + currentQuestion.theme + " / " + currentQuestion.coverageRole;
    delete app.dataset.empty;
  }
  renderProgress(state);
  updateAnswerState();
  if (state.activeJob) {
    currentJobId = state.activeJob.id;
    renderJob(state.activeJob);
    startJobPolling();
  }
}

function selectedAnswer() {
  const selected = answerInputs.find((input) => input.checked);
  return selected ? selected.value : "";
}

function renderProgress(state) {
  const total = state.progress && Number.isInteger(state.progress.total) ? state.progress.total : 0;
  const answered = state.progress && Number.isInteger(state.progress.answered) ? state.progress.answered : 0;
  const currentNumber = currentQuestion ? Math.min(total, answered + 1) : answered;
  progressLabel.textContent = total > 0 ? "設問 " + currentNumber + "/" + total : "設問 -/-";
  const ratio = total > 0 ? Math.min(1, currentNumber / total) : 0;
  progressFill.style.width = Math.round(ratio * 100) + "%";
}

function updateAnswerState() {
  submitAnswer.disabled = isSubmittingAnswer || !currentQuestion || !selectedAnswer();
}

for (const input of answerInputs) {
  input.addEventListener("change", updateAnswerState);
}

async function submitSelectedAnswer() {
  if (isSubmittingAnswer) {
    return;
  }
  if (!currentQuestion) {
    setStatus("回答できる質問がありません", "warning");
    return;
  }
  const answer = selectedAnswer();
  if (!answer) {
    setStatus("回答を選んでください", "warning");
    return;
  }
  isSubmittingAnswer = true;
  updateAnswerState();
  setStatus("回答を保存中...");
  const submittedQuestionId = currentQuestion.id;
  try {
    const result = await fetchJsonResult("/api/self-understanding/answers", {
      method: "POST",
      body: JSON.stringify({
        questionId: submittedQuestionId,
        answer,
      }),
    });
    if (!result.body.questionState) {
      throw new Error("回答後の質問状態が返っていません");
    }
    for (const input of answerInputs) {
      input.checked = false;
    }
    renderQuestionState(result.body.questionState);
    setStatus(timingStatus("回答を保存しました", result.timing));
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "回答保存に失敗しました", "error");
  } finally {
    isSubmittingAnswer = false;
    updateAnswerState();
  }
}

answerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submitSelectedAnswer();
});

requestGeneration.addEventListener("click", async () => {
  requestGeneration.disabled = true;
  setStatus("質問生成ジョブを作成中...");
  try {
    const result = await fetchJson("/api/self-understanding/generation-jobs", {
      method: "POST",
      body: JSON.stringify({}),
    });
    currentJobId = result.jobId;
    renderJob({ id: result.jobId, status: result.status, message: "生成待ちです" });
    startJobPolling();
    setStatus("質問生成ジョブをキューに入れました");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "生成ジョブを作成できませんでした", "error");
  } finally {
    requestGeneration.disabled = false;
  }
});

enableNotifications.addEventListener("click", async () => {
  try {
    await ensurePushSubscription();
    setStatus("通知を有効にしました");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "通知を有効にできませんでした", "error");
  }
});

async function ensurePushSubscription() {
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("このブラウザではPush通知を使えません");
  }
  await navigator.serviceWorker.register("/service-worker.js");
  const config = await fetchJson("/api/notifications/config", { method: "GET", headers: {} });
  if (!config.publicKey) {
    throw new Error("通知用の公開鍵が未設定です");
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("通知が許可されていません");
  }
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey),
    });
  }
  await fetchJson("/api/notifications/subscriptions", {
    method: "POST",
    body: JSON.stringify(subscription.toJSON()),
  });
}

function urlBase64ToUint8Array(value) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return output;
}

function renderJob(job) {
  if (!job || !job.id) {
    jobStatus.textContent = "生成ジョブはありません";
    return;
  }
  jobStatus.textContent = job.id + " / " + job.status + (job.message ? " / " + job.message : "");
}

function startJobPolling() {
  if (!currentJobId || jobPollTimer) {
    return;
  }
  jobPollTimer = window.setInterval(async () => {
    try {
      const result = await fetchJson("/api/self-understanding/generation-jobs/" + encodeURIComponent(currentJobId), {
        method: "GET",
        headers: {},
      });
      renderJob(result.job);
      if (result.job.status === "completed" || result.job.status === "failed") {
        window.clearInterval(jobPollTimer);
        jobPollTimer = 0;
        await loadQuestionState();
      }
    } catch (error) {
      renderJob({ id: currentJobId, status: "unknown", message: "状態取得に失敗しました" });
    }
  }, 15000);
}

loadQuestionState().catch((error) => {
  setStatus(error instanceof Error ? error.message : "質問を読み込めませんでした", "error");
});`;

const MEMOS_JS = `const app = document.getElementById("memos-app");
const listView = document.getElementById("memo-list-view");
const detailView = document.getElementById("memo-detail-view");
const memoList = document.getElementById("memo-list");
const memoCount = document.getElementById("memo-count");
const memoStatus = document.getElementById("memo-status");
const detailTitle = document.getElementById("memo-detail-title");
const detailDate = document.getElementById("memo-detail-date");
const detailTarget = document.getElementById("memo-detail-target");
const detailSource = document.getElementById("memo-detail-source");
const detailBody = document.getElementById("memo-detail-body");
const detailPrimary = document.getElementById("memo-detail-primary");
const detailBack = document.getElementById("memo-detail-back");
const filters = {
  status: Array.from(document.querySelectorAll('input[name="memo_status"]')),
  target: Array.from(document.querySelectorAll('input[name="memo_target"]')),
  dateFrom: document.getElementById("memo-date-from"),
  dateTo: document.getElementById("memo-date-to"),
};
let items = [];
let selectedItem = null;
let selectedDetail = null;
let isUpdatingStatus = false;
let isDetailLoading = false;
let detailLoadFailed = false;
let loadSequence = 0;
let detailLoadSequence = 0;

function selectedValue(inputs) {
  const selected = inputs.find((input) => input.checked);
  return selected ? selected.value : "all";
}

function setStatus(text, state = "") {
  memoStatus.dataset.state = state;
  memoStatus.textContent = text;
}

async function fetchJsonResult(path, options = {}) {
  const startedAt = performance.now();
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Capture-Request": "1",
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  const timing = responseTiming(response, startedAt);
  if (!response.ok) {
    throw new Error(body.error || "Request failed");
  }
  return { body, timing };
}

async function fetchJson(path, options = {}) {
  const result = await fetchJsonResult(path, options);
  return result.body;
}

function responseTiming(response, startedAt) {
  return {
    totalMs: performance.now() - startedAt,
    serverMs: serverTimingTotal(response.headers.get("Server-Timing") || ""),
  };
}

function serverTimingTotal(header) {
  const match = header.match(/(?:^|,\\s*)total;dur=([0-9.]+)/);
  return match ? Number(match[1]) : 0;
}

function timingStatus(message, timing) {
  if (!timing) {
    return message;
  }
  const total = Math.round(timing.totalMs);
  const server = Math.round(timing.serverMs);
  return server > 0
    ? message + "（通信 " + total + "ms / サーバー " + server + "ms）"
    : message + "（通信 " + total + "ms）";
}

function currentFilterSnapshot() {
  return {
    status: selectedValue(filters.status),
    target: selectedValue(filters.target),
    dateFrom: filters.dateFrom.value,
    dateTo: filters.dateTo.value,
  };
}

function buildListPath(snapshot, cursor = "") {
  const params = new URLSearchParams();
  params.set("status", snapshot.status);
  params.set("target", snapshot.target);
  if (snapshot.dateFrom) {
    params.set("date_from", snapshot.dateFrom);
  }
  if (snapshot.dateTo) {
    params.set("date_to", snapshot.dateTo);
  }
  if (cursor) {
    params.set("cursor", cursor);
  }
  return "/api/captures?" + params.toString();
}

async function loadMemos() {
  const sequence = ++loadSequence;
  const snapshot = currentFilterSnapshot();
  setStatus("読み込み中...");
  let cursor = "";
  const collected = [];
  let lastTiming = null;
  do {
    const result = await fetchJsonResult(buildListPath(snapshot, cursor), { method: "GET", headers: {} });
    if (sequence !== loadSequence) {
      return;
    }
    collected.push(...(result.body.items || []));
    cursor = result.body.nextCursor || "";
    lastTiming = result.timing;
    items = collected.sort(compareMemoItems);
    renderList(Boolean(cursor));
    setStatus(cursor
      ? timingStatus(items.length + "件を表示しました。続きを読み込み中...", result.timing)
      : timingStatus(items.length + "件を読み込みました", result.timing));
  } while (cursor);
  if (sequence !== loadSequence) {
    return;
  }
  items = collected.sort(compareMemoItems);
  renderList(false);
  setStatus(timingStatus(items.length + "件を読み込みました", lastTiming));
}

function renderList(searchingMore = false) {
  memoCount.textContent = items.length + "件";
  memoList.innerHTML = "";
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = searchingMore ? "条件に一致するメモを検索中..." : "条件に一致するメモはありません。";
    memoList.append(empty);
    return;
  }
  for (const item of items) {
    const row = document.createElement("button");
    row.className = "memo-row";
    row.type = "button";
    row.dataset.path = item.path;
    row.innerHTML =
      '<span class="memo-row-title">' + escapeHtml(item.title) + '</span>' +
      '<span class="memo-row-excerpt">' + escapeHtml(item.excerpt || "") + '</span>' +
      '<span class="memo-row-meta">' +
        '<span class="memo-row-meta-left">' +
          '<time datetime="' + escapeHtml(item.capturedAt || "") + '">' + escapeHtml(item.date || "") + '</time>' +
          '<span>' + escapeHtml(item.sourceHost || item.kind || "自分のメモ") + '</span>' +
        '</span>' +
        '<span class="pill"' + (item.status === "done" ? ' data-tone="dark"' : "") + '>' + escapeHtml(statusLabel(item.status)) + '</span>' +
      '</span>';
    row.addEventListener("click", () => openDetail(item));
    memoList.append(row);
  }
}

async function openDetail(item) {
  const sequence = ++detailLoadSequence;
  selectedItem = item;
  selectedDetail = { ...item, body: "" };
  isDetailLoading = true;
  detailLoadFailed = false;
  renderDetail();
  listView.hidden = true;
  detailView.hidden = false;
  window.scrollTo(0, 0);
  setStatus("詳細を読み込み中...");
  try {
    const result = await fetchJsonResult("/api/captures/detail?path=" + encodeURIComponent(item.path), {
      method: "GET",
      headers: {},
    });
    if (sequence !== detailLoadSequence) {
      return;
    }
    selectedDetail = result.body.item;
    isDetailLoading = false;
    detailLoadFailed = false;
    renderDetail();
    setStatus(timingStatus("詳細を読み込みました", result.timing));
  } catch (error) {
    if (sequence !== detailLoadSequence) {
      return;
    }
    isDetailLoading = false;
    detailLoadFailed = true;
    const message = error instanceof Error ? error.message : "詳細を読み込めませんでした";
    renderDetail();
    setStatus(message, "error");
  }
}

function renderDetail() {
  const item = selectedDetail;
  detailTitle.textContent = item.title;
  detailDate.textContent = item.date || item.capturedAt || "";
  detailTarget.textContent = item.target === "knowledge" ? "Knowledge" : "Journal";
  detailSource.innerHTML = item.sourceUrl
    ? '<a href="' + escapeHtml(item.sourceUrl) + '" rel="noreferrer" target="_blank">' + escapeHtml(item.sourceUrl) + '</a>'
    : escapeHtml(item.sourceHost || item.kind || "自分のメモ");
  detailBody.textContent = detailLoadFailed
    ? "本文を読み込めませんでした。一覧に戻って再度開いてください。"
    : isDetailLoading ? "本文を読み込み中..." : item.body || "";
  syncDetailButtons();
}

function syncDetailButtons() {
  const status = selectedDetail ? selectedDetail.status : "inbox";
  detailPrimary.textContent = status === "done" ? "未完了に戻す" : "完了にする";
  detailPrimary.disabled = isUpdatingStatus || isDetailLoading || detailLoadFailed || !selectedDetail;
}

async function updateSelectedStatus(nextStatus) {
  if (!selectedDetail || isUpdatingStatus || isDetailLoading) {
    return;
  }
  isUpdatingStatus = true;
  syncDetailButtons();
  setStatus("状態を更新中...");
  try {
    await fetchJson("/api/captures/status", {
      method: "POST",
      body: JSON.stringify({
        path: selectedDetail.path,
        status: nextStatus,
      }),
    });
    selectedDetail.status = nextStatus;
    if (selectedItem) {
      selectedItem.status = nextStatus;
    }
    const snapshot = currentFilterSnapshot();
    const updatedItem = selectedItem || selectedDetail;
    items = items.filter((item) => item.path !== selectedDetail.path);
    if (captureItemMatchesSnapshot(updatedItem, snapshot)) {
      items.push(updatedItem);
      items.sort(compareMemoItems);
    }
    syncDetailButtons();
    renderList();
    setStatus(nextStatus === "done" ? "完了にしました" : "未完了に戻しました");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "状態を更新できませんでした", "error");
  } finally {
    isUpdatingStatus = false;
    syncDetailButtons();
  }
}

function closeDetail() {
  detailLoadSequence += 1;
  detailView.hidden = true;
  listView.hidden = false;
  selectedItem = null;
  selectedDetail = null;
  isDetailLoading = false;
  detailLoadFailed = false;
  setStatus("");
  window.scrollTo(0, 0);
}

function statusLabel(status) {
  if (status === "done") {
    return "完了";
  }
  return "未完了";
}

function captureItemMatchesSnapshot(item, snapshot) {
  if (snapshot.status !== "all" && item.status !== snapshot.status) {
    return false;
  }
  if (snapshot.target !== "all" && item.target !== snapshot.target) {
    return false;
  }
  if (snapshot.dateFrom && item.date < snapshot.dateFrom) {
    return false;
  }
  if (snapshot.dateTo && item.date > snapshot.dateTo) {
    return false;
  }
  return true;
}

function compareMemoItems(left, right) {
  return String(right.capturedAt || "").localeCompare(String(left.capturedAt || ""));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

for (const input of [...filters.status, ...filters.target]) {
  input.addEventListener("change", () => {
    loadMemos().catch((error) => setStatus(error instanceof Error ? error.message : "メモを読み込めませんでした", "error"));
  });
}
filters.dateFrom.addEventListener("change", () => {
  loadMemos().catch((error) => setStatus(error instanceof Error ? error.message : "メモを読み込めませんでした", "error"));
});
filters.dateTo.addEventListener("change", () => {
  loadMemos().catch((error) => setStatus(error instanceof Error ? error.message : "メモを読み込めませんでした", "error"));
});
detailBack.addEventListener("click", closeDetail);
detailPrimary.addEventListener("click", () => {
  updateSelectedStatus(selectedDetail && selectedDetail.status === "done" ? "inbox" : "done");
});

loadMemos().catch((error) => setStatus(error instanceof Error ? error.message : "メモを読み込めませんでした", "error"));`;

const ANSWERS_JS = `const app = document.getElementById("answers-app");
const answerStatus = document.getElementById("answer-status");
const answeredMetric = document.getElementById("answered-metric");
const coverageMetric = document.getElementById("coverage-metric");
const conditionalMetric = document.getElementById("conditional-metric");
const summarySignalList = document.getElementById("summary-signal-list");
const traitRadar = document.getElementById("trait-radar");
const traitList = document.getElementById("trait-list");
const clusterList = document.getElementById("cluster-list");
const distributionDonut = document.getElementById("answer-donut");
const distributionLegend = document.getElementById("answer-legend");
const answerLogList = document.getElementById("answer-log-list");
const insightList = document.getElementById("insight-list");
const updatedAt = document.getElementById("answers-updated-at");
const colors = {
  A2: "#262626",
  A1: "#8f8f8d",
  N0: "#c4c4c2",
  B1: "#d8d8d6",
  B2: "#eeeeec",
};
const labels = {
  A2: "強く賛成",
  A1: "やや賛成",
  N0: "どちらでもない",
  B1: "やや反対",
  B2: "強く反対",
};
const traitDisplayOrder = [
  "honesty_humility",
  "emotionality",
  "extraversion",
  "agreeableness",
  "conscientiousness",
  "openness",
];
const traitDisplayProfiles = {
  honesty_humility: {
    label: "公正さ",
    highLabel: "公正・節度",
    lowLabel: "戦略的獲得",
    invert: false,
  },
  emotionality: {
    label: "情緒安定性",
    highLabel: "落ち着く",
    lowLabel: "リスク敏感",
    invert: true,
  },
  extraversion: {
    label: "外向性",
    highLabel: "外に出す",
    lowLabel: "内で整える",
    invert: false,
  },
  agreeableness: {
    label: "協調性",
    highLabel: "関係を保つ",
    lowLabel: "率直に主張",
    invert: false,
  },
  conscientiousness: {
    label: "計画性",
    highLabel: "計画・完遂",
    lowLabel: "柔軟に調整",
    invert: false,
  },
  openness: {
    label: "開放性",
    highLabel: "新しく探る",
    lowLabel: "実用に絞る",
    invert: false,
  },
};

function setStatus(text, state = "") {
  answerStatus.dataset.state = state;
  answerStatus.textContent = text;
}

async function fetchJson(path) {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: {
      "X-Capture-Request": "1",
    },
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || "Request failed");
  }
  return body;
}

async function loadInsights() {
  setStatus("読み込み中...");
  const insights = await fetchJson("/api/self-understanding/insights");
  renderInsights(insights);
  setStatus("");
}

function renderInsights(insights) {
  const total = insights.totals.answered || 0;
  const queuedTotal = insights.totals.totalQuestions || 0;
  const coverage = insights.coverage || {};
  const summarySignals = insights.summarySignals || {};
  answeredMetric.innerHTML = '<strong>' + total + '</strong><small>/ ' + queuedTotal + '問</small>';
  coverageMetric.innerHTML = '<strong>' + (coverage.multiAnswerClusters || 0) + '</strong><small>/ ' + (coverage.clusters || 0) + '軸</small>';
  conditionalMetric.innerHTML = '<strong>' + (coverage.conditionalClusters || 0) + '</strong><small>軸</small>';
  updatedAt.textContent = insights.updatedAt ? "最終更新: " + insights.updatedAt : "";
  renderSummarySignals(summarySignals, coverage);
  renderTraitRadar(insights.traitSummaries || [], insights.traitCoverage || {});
  renderTraits(insights.traitSummaries || [], insights.traitCoverage || {});
  renderClusters(insights.clusters || []);
  renderDistribution(insights.distribution, total);
  renderAnswerLog(insights.recentAnswers || []);
  renderInsightList(insights.tendencies || []);
}

function renderSummarySignals(summarySignals, coverage) {
  summarySignalList.innerHTML = "";
  const remainingTrunks = coverage.remainingTrunks || [];
  const cards = [
    {
      label: "いま見えている輪郭",
      title: summarySignals.primary || "未回答",
      detail: "複数回答がある分析軸を優先して表示します。",
    },
    {
      label: "条件で変わる領域",
      title: namesOrFallback(summarySignals.conditional, "まだ目立つ条件差はありません"),
      detail: "選んだ側や保留が混ざる分析軸です。",
    },
    {
      label: "まだ薄い領域",
      title: namesOrFallback(summarySignals.thin, remainingTrunks.length ? "未回答の幹あり" : "追加回答待ち"),
      detail: remainingTrunks.length
        ? "未回答の幹: " + remainingTrunks.slice(0, 3).map((item) => item.label).join("、")
        : "1問だけの分析軸は断定せず仮説扱いにします。",
    },
  ];
  for (const card of cards) {
    const item = document.createElement("article");
    item.className = "summary-signal-card";
    item.innerHTML =
      '<span>' + escapeHtml(card.label) + '</span>' +
      '<strong>' + escapeHtml(card.title) + '</strong>' +
      '<small>' + escapeHtml(card.detail) + '</small>';
    summarySignalList.append(item);
  }
}

function namesOrFallback(items, fallback) {
  const names = (items || []).slice(0, 2).map((item) => item.label).filter(Boolean);
  return names.length ? names.join("、") : fallback;
}

function orderedTraitDisplays(traits) {
  return traits.slice()
    .sort((left, right) => traitOrderIndex(left.id) - traitOrderIndex(right.id) || left.label.localeCompare(right.label))
    .map(toTraitDisplay);
}

function traitOrderIndex(id) {
  const index = traitDisplayOrder.indexOf(id);
  return index === -1 ? traitDisplayOrder.length : index;
}

function toTraitDisplay(trait) {
  const profile = traitDisplayProfiles[trait.id] || {
    label: trait.label || "心理特性",
    highLabel: trait.poleALabel || "高い",
    lowLabel: trait.poleBLabel || "低い",
    invert: false,
  };
  const rawScore = clampPercent(trait.scorePercent);
  const displayScore = profile.invert ? 100 - rawScore : rawScore;
  const level = traitDisplayLevel(displayScore, trait.total || 0);
  return {
    ...trait,
    displayLabel: profile.label,
    displayScore,
    highLabel: profile.highLabel,
    lowLabel: profile.lowLabel,
    levelLabel: level.label,
    levelTone: level.tone,
    displaySummary: traitDisplaySummary(profile, trait.total || 0, level),
  };
}

function traitDisplayLevel(score, total) {
  if (!total) {
    return { label: "未検証", tone: "neutral" };
  }
  if (score >= 68) {
    return { label: "高め", tone: "high" };
  }
  if (score > 56) {
    return { label: "やや高め", tone: "high" };
  }
  if (score <= 32) {
    return { label: "低め", tone: "low" };
  }
  if (score < 44) {
    return { label: "やや低め", tone: "low" };
  }
  return { label: "中間", tone: "neutral" };
}

function traitDisplaySummary(profile, total, level) {
  if (!total) {
    return profile.label + " 未検証";
  }
  if (level.tone === "high") {
    return profile.label + " " + level.label + ": " + profile.highLabel;
  }
  if (level.tone === "low") {
    return profile.label + " " + level.label + ": " + profile.lowLabel;
  }
  return profile.label + " " + level.label + ": 場面で揺れる";
}

function renderTraitRadar(traits, coverage) {
  const displayTraits = orderedTraitDisplays(traits);
  traitRadar.innerHTML = "";
  if (!displayTraits.length) {
    traitRadar.hidden = true;
    return;
  }
  traitRadar.hidden = false;
  const undercoveredIds = new Set((coverage.undercoveredTraits || []).map((trait) => trait.id));
  const total = displayTraits.length;
  const radius = 78;
  const labelRadius = 108;
  const rings = [25, 50, 75, 100].map((level) =>
    '<polygon class="trait-radar-grid" data-level="' + level + '" points="' + radarPolygonPoints(total, level, radius) + '"></polygon>'
  ).join("");
  const axes = displayTraits.map((trait, index) => {
    const outer = radarPoint(index, total, 100, radius);
    return '<line class="trait-radar-axis" x1="0" y1="0" x2="' + outer.x + '" y2="' + outer.y + '"></line>';
  }).join("");
  const areaPoints = displayTraits.map((trait, index) => {
    const point = radarPoint(index, total, trait.displayScore, radius);
    return point.x + "," + point.y;
  }).join(" ");
  const points = displayTraits.map((trait, index) => {
    const point = radarPoint(index, total, trait.displayScore, radius);
    const coverageState = undercoveredIds.has(trait.id) ? "thin" : "ready";
    return '<circle class="trait-radar-point" data-coverage="' + coverageState + '" cx="' + point.x + '" cy="' + point.y + '" r="3.8"></circle>';
  }).join("");
  const axisLabels = displayTraits.map((trait, index) => {
    const point = radarPoint(index, total, 100, labelRadius);
    const anchor = radarTextAnchor(point.x);
    return '<text class="trait-radar-label" x="' + point.x + '" y="' + point.y + '" text-anchor="' + anchor + '">' +
      '<tspan x="' + point.x + '">' + escapeHtml(trait.displayLabel) + '</tspan>' +
      '<tspan x="' + point.x + '" dy="12">' + trait.displayScore + '</tspan>' +
    '</text>';
  }).join("");
  traitRadar.innerHTML =
    '<div class="trait-radar-figure">' +
      '<svg viewBox="-156 -144 312 288" role="img" aria-label="心理特性レーダー">' +
        rings +
        axes +
        '<polygon class="trait-radar-area" points="' + areaPoints + '"></polygon>' +
        points +
        axisLabels +
      '</svg>' +
    '</div>';
}

function radarPolygonPoints(total, percent, radius) {
  return Array.from({ length: total }, (_, index) => {
    const point = radarPoint(index, total, percent, radius);
    return point.x + "," + point.y;
  }).join(" ");
}

function radarPoint(index, total, percent, radius) {
  const angle = -Math.PI / 2 + 2 * Math.PI * index / total;
  const distance = radius * clampPercent(percent) / 100;
  return {
    x: roundRadarNumber(Math.cos(angle) * distance),
    y: roundRadarNumber(Math.sin(angle) * distance),
  };
}

function roundRadarNumber(value) {
  return Number(value.toFixed(2));
}

function radarTextAnchor(x) {
  if (x > 8) {
    return "start";
  }
  if (x < -8) {
    return "end";
  }
  return "middle";
}

function renderTraits(traits, coverage) {
  traitList.innerHTML = "";
  if (!traits.length) {
    traitRadar.hidden = true;
    traitList.innerHTML = '<p class="empty-state">心理特性を集計できる回答がありません。</p>';
    return;
  }
  const undercoveredIds = new Set((coverage.undercoveredTraits || []).map((trait) => trait.id));
  for (const trait of orderedTraitDisplays(traits)) {
    const article = document.createElement("article");
    article.className = "profile-cluster trait-cluster";
    article.dataset.coverage = undercoveredIds.has(trait.id) ? "thin" : "ready";
    article.innerHTML =
      '<div class="profile-cluster-header">' +
        '<h3 class="profile-cluster-title">' + escapeHtml(trait.displayLabel) + '</h3>' +
        '<span class="profile-cluster-confidence">' + escapeHtml(trait.confidence) + '</span>' +
      '</div>' +
      '<p class="profile-cluster-reading">' + escapeHtml(trait.displaySummary + " / " + trait.reading) + '</p>' +
      traitScale(trait) +
      '<div class="trait-coverage-row">' +
        '<span>回答 ' + Number(trait.total || 0) + ' / 目標 ' + Number(trait.targetItems || 0) + '</span>' +
        '<span>根拠 ' + (trait.evidenceIds || []).length + '件</span>' +
      '</div>' +
      '<details class="cluster-evidence">' +
        '<summary>根拠質問 ' + (trait.evidenceIds || []).length + '件</summary>' +
        '<div class="cluster-evidence-list">' + traitEvidenceRows(trait.items || []) + '</div>' +
      '</details>';
    traitList.append(article);
  }
}

function traitScale(trait) {
  const percent = clampPercent(trait.displayScore);
  const position = Math.round(percent / 5) * 5;
  return '<div>' +
    '<span class="cluster-scale" aria-label="' + escapeHtml(trait.displaySummary) + '">' +
      '<span class="cluster-scale-marker" data-position="' + position + '"></span>' +
    '</span>' +
    '<div class="cluster-scale-labels"><span>低い</span><span>中間</span><span>高い</span></div>' +
  '</div>';
}

function traitEvidenceRows(items) {
  if (!items.length) {
    return '<p class="empty-state">根拠質問がありません。</p>';
  }
  return items.map((item) =>
    '<div class="cluster-evidence-row">' +
      '<span>' + escapeHtml(item.questionText || item.id) + '</span>' +
      '<span class="cluster-evidence-answer">' +
        '<strong>' + escapeHtml(item.answerLabel) + '</strong>' +
        '<small>' + escapeHtml(item.selectedTraitMeaning || "") + '</small>' +
      '</span>' +
    '</div>'
  ).join("");
}

function renderClusters(clusters) {
  clusterList.innerHTML = "";
  if (!clusters.length) {
    clusterList.innerHTML = '<p class="empty-state">まだ自己理解マップを作れる回答がありません。</p>';
    return;
  }
  for (const cluster of clusters) {
    const article = document.createElement("article");
    article.className = "profile-cluster";
    article.innerHTML =
      '<div class="profile-cluster-header">' +
        '<h3 class="profile-cluster-title">' + escapeHtml(cluster.label) + '</h3>' +
        '<span class="profile-cluster-confidence">' + escapeHtml(cluster.confidence) + '</span>' +
      '</div>' +
      '<p class="profile-cluster-reading">' + escapeHtml(cluster.direction + " / " + cluster.reading) + '</p>' +
      clusterScale(cluster) +
      '<div class="cluster-answer-dots" aria-label="根拠回答">' + clusterDots(cluster.items || []) + '</div>' +
      '<details class="cluster-evidence">' +
        '<summary>根拠質問 ' + (cluster.evidenceIds || []).length + '件</summary>' +
        '<div class="cluster-evidence-list">' + clusterEvidenceRows(cluster.items || []) + '</div>' +
      '</details>';
    clusterList.append(article);
  }
}

function clusterScale(cluster) {
  const percent = clampPercent(cluster.scorePercent);
  const position = Math.round(percent / 5) * 5;
  const disagreeLabel = cluster.disagreeMeaningLabel || "反対側";
  const agreeLabel = cluster.agreeMeaningLabel || "賛成側";
  return '<div>' +
    '<span class="cluster-scale" aria-label="' + escapeHtml(cluster.direction) + '">' +
      '<span class="cluster-scale-marker" data-position="' + position + '"></span>' +
    '</span>' +
    '<div class="cluster-scale-labels"><span>' + escapeHtml(disagreeLabel) + '</span><span>保留</span><span>' + escapeHtml(agreeLabel) + '</span></div>' +
  '</div>';
}

function clusterDots(items) {
  return items.map((item) =>
    '<span class="cluster-answer-dot" data-score="' + escapeHtml(item.semanticScore ?? item.score) + '" title="' +
      escapeHtml(item.answerLabel + " / " + (item.analysisAxisLabel || item.theme || item.axis || item.id)) + '"></span>'
  ).join("");
}

function clusterEvidenceRows(items) {
  if (!items.length) {
    return '<p class="empty-state">根拠質問がありません。</p>';
  }
  return items.map((item) =>
    '<div class="cluster-evidence-row">' +
      '<span>' + escapeHtml(item.questionText || item.id) + '</span>' +
      '<span class="cluster-evidence-answer">' +
        '<strong>' + escapeHtml(item.answerLabel) + '</strong>' +
        '<small>' + escapeHtml(item.selectedMeaning || "") + '</small>' +
      '</span>' +
    '</div>'
  ).join("");
}

function renderDistribution(distribution, total) {
  const order = ["A2", "A1", "N0", "B1", "B2"];
  distributionDonut.innerHTML = "";
  distributionDonut.append(createDonutSvg(distribution, total, order));
  distributionDonut.dataset.center = total + "\\n回答";
  distributionLegend.innerHTML = "";
  for (const key of order) {
    const count = distribution[key] || 0;
    const percent = total > 0 ? Math.round(count / total * 100) : 0;
    const row = document.createElement("div");
    row.className = "answer-legend-row";
    row.innerHTML =
      '<span class="answer-swatch" data-answer="' + key + '"></span>' +
      '<span>' + labels[key] + '</span>' +
      '<strong>' + count + ' (' + percent + '%)</strong>';
    distributionLegend.append(row);
  }
}

function createDonutSvg(distribution, total, order) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 120 120");
  svg.setAttribute("aria-hidden", "true");
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const base = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  base.setAttribute("cx", "60");
  base.setAttribute("cy", "60");
  base.setAttribute("r", String(radius));
  base.setAttribute("fill", "none");
  base.setAttribute("stroke", "#e6e6e4");
  base.setAttribute("stroke-width", "18");
  svg.append(base);
  if (total <= 0) {
    return svg;
  }
  let offset = 0;
  for (const key of order) {
    const count = distribution[key] || 0;
    if (!count) {
      continue;
    }
    const length = count / total * circumference;
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "60");
    circle.setAttribute("cy", "60");
    circle.setAttribute("r", String(radius));
    circle.setAttribute("fill", "none");
    circle.setAttribute("stroke", colors[key]);
    circle.setAttribute("stroke-width", "18");
    circle.setAttribute("stroke-dasharray", length.toFixed(2) + " " + (circumference - length).toFixed(2));
    circle.setAttribute("stroke-dashoffset", (-offset).toFixed(2));
    svg.append(circle);
    offset += length;
  }
  return svg;
}

function renderAnswerLog(answers) {
  answerLogList.innerHTML = "";
  if (!answers.length) {
    answerLogList.innerHTML = '<p class="empty-state">まだ回答ログがありません。質問画面から回答するとここに表示されます。</p>';
    return;
  }
  for (const answer of answers) {
    const row = document.createElement("div");
    row.className = "answer-log-row";
    row.innerHTML =
      '<span class="pill">' + escapeHtml(answer.analysisAxisLabel || answer.theme || answer.axis) + '</span>' +
      '<span class="answer-log-question">' + escapeHtml(answer.questionText || answer.id) + '</span>' +
      '<strong>' + escapeHtml(answer.answerLabel) + '</strong>' +
      '<time datetime="' + escapeHtml(answer.askedAt) + '">' + escapeHtml(shortDate(answer.askedAt)) + '</time>';
    answerLogList.append(row);
  }
}

function renderInsightList(tendencies) {
  insightList.innerHTML = "";
  const rows = tendencies.length ? tendencies : ["回答が増えると、ここに傾向が表示されます。"];
  for (const text of rows) {
    const item = document.createElement("li");
    item.textContent = text;
    insightList.append(item);
  }
}

function shortDate(value) {
  if (!value) {
    return "";
  }
  const parts = value.split("-");
  return parts.length === 3 ? parts[1] + "/" + parts[2] : value;
}

function clampPercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return 50;
  }
  return Math.max(0, Math.min(100, Math.round(number)));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

loadInsights().catch((error) => setStatus(error instanceof Error ? error.message : "回答傾向を読み込めませんでした", "error"));`;

const STUDY_JS = `const STUDY_DB_NAME = "capture-study";
const STUDY_DB_VERSION = 1;
const REVIEW_STORE = "reviews";
const HISTORY_STORE = "history";
const NEW_QUESTIONS_PER_SESSION = 10;
const RETRY_INSERT_OFFSET = 3;
const TEN_MINUTES_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const CHOICE_DOC_QUESTION_TYPES = new Set(["choose-api", "code-fill"]);
const LEGACY_CHOICE_ID_SUFFIXES = ["-output", "-front", "-behavior", "-compare"];

function studyQuestionKey(deckId, questionId) {
  return deckId + ":" + questionId;
}

function createDefaultReviewState(deckId, cardId, questionId, questionType, nowMs) {
  return {
    cardKey: studyQuestionKey(deckId, questionId),
    deckId,
    cardId,
    questionId,
    questionType,
    ease: 2.5,
    intervalDays: 0,
    repetition: 0,
    dueAt: nowMs,
    lastReviewedAt: null,
    lapses: 0,
  };
}

function scheduleReview(state, grade, nowMs) {
  const current = normalizeReviewState(state);
  if (grade !== "again" && grade !== "good") {
    throw new Error("Unknown study grade: " + grade);
  }
  if (!Number.isFinite(nowMs)) {
    throw new Error("nowMs must be finite");
  }

  if (grade === "again") {
    const nextEase = roundEase(Math.max(1.3, current.ease - 0.2));
    return {
      ...current,
      ease: nextEase,
      intervalDays: 0,
      repetition: 0,
      dueAt: nowMs + TEN_MINUTES_MS,
      lastReviewedAt: nowMs,
      lapses: current.lapses + 1,
    };
  }

  const nextRepetition = current.repetition + 1;
  let nextInterval = 1;
  if (nextRepetition === 2) {
    nextInterval = 3;
  } else if (nextRepetition > 2) {
    nextInterval = Math.max(1, Math.round(current.intervalDays * current.ease));
  }
  return {
    ...current,
    intervalDays: nextInterval,
    repetition: nextRepetition,
    dueAt: nowMs + nextInterval * DAY_MS,
    lastReviewedAt: nowMs,
  };
}

function normalizeReviewState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("review state must be an object");
  }
  const cardKey = requiredString(state.cardKey, "cardKey");
  const deckId = requiredString(state.deckId, "deckId");
  const cardId = requiredString(state.cardId, "cardId");
  const questionId = requiredString(state.questionId, "questionId");
  const questionType = requiredString(state.questionType, "questionType");
  return {
    cardKey,
    deckId,
    cardId,
    questionId,
    questionType,
    ease: requiredFiniteNumber(state.ease, "ease"),
    intervalDays: requiredFiniteNumber(state.intervalDays, "intervalDays"),
    repetition: requiredFiniteNumber(state.repetition, "repetition"),
    dueAt: requiredFiniteNumber(state.dueAt, "dueAt"),
    lastReviewedAt: state.lastReviewedAt === null ? null : requiredFiniteNumber(state.lastReviewedAt, "lastReviewedAt"),
    lapses: requiredFiniteNumber(state.lapses, "lapses"),
  };
}

function requiredString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("review state " + label + " must be a non-empty string");
  }
  return value;
}

function requiredFiniteNumber(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error("review state " + label + " must be finite");
  }
  return number;
}

function roundEase(value) {
  return Math.round(value * 100) / 100;
}

function buildQueue(deck, reviews, nowMs, newLimit = NEW_QUESTIONS_PER_SESSION, rng = Math.random) {
  if (!deck || typeof deck !== "object" || !Array.isArray(deck.cards)) {
    throw new Error("deck must include cards");
  }
  if (!Array.isArray(reviews)) {
    throw new Error("reviews must be an array");
  }
  if (!Number.isFinite(nowMs)) {
    throw new Error("nowMs must be finite");
  }
  if (typeof rng !== "function") {
    throw new Error("rng must be a function");
  }
  const questions = flattenStudyQuestions(deck);
  const questionById = new Map(questions.map((item) => [item.question.id, item]));
  const reviewByQuestionId = new Map();
  const dueItems = [];
  for (const review of reviews) {
    if (review.deckId !== deck.id || typeof review.questionId !== "string" || !questionById.has(review.questionId)) {
      continue;
    }
    reviewByQuestionId.set(review.questionId, review);
    if (Number(review.dueAt) <= nowMs) {
      dueItems.push({
        ...questionById.get(review.questionId),
        review,
        cardKey: review.cardKey,
      });
    }
  }
  const newItems = [];
  for (const item of questions) {
    if (newItems.length >= newLimit) {
      break;
    }
    if (!reviewByQuestionId.has(item.question.id)) {
      newItems.push({
        ...item,
        review: null,
        cardKey: studyQuestionKey(deck.id, item.question.id),
      });
    }
  }
  return shuffleItems(dueItems, rng).concat(shuffleItems(newItems, rng));
}

function flattenStudyQuestions(deck) {
  const items = [];
  for (const card of deck.cards) {
    if (!card || typeof card !== "object" || !Array.isArray(card.questions)) {
      throw new Error("study card must include questions");
    }
    for (const question of card.questions) {
      items.push({ card, question });
    }
  }
  return items;
}

function buildChoices(question, choiceCount = 4, rng = Math.random) {
  if (!question || typeof question !== "object" || !Array.isArray(question.choices)) {
    throw new Error("question must include choices");
  }
  if (!Number.isInteger(choiceCount) || choiceCount < 2) {
    throw new Error("choiceCount must be an integer greater than 1");
  }
  if (typeof rng !== "function") {
    throw new Error("rng must be a function");
  }

  if (question.choices.length !== choiceCount) {
    throw new Error("question choices must match choiceCount");
  }
  return shuffleItems(question.choices.map((choice) => {
    const id = requiredChoiceText(choice.id, "choice.id");
    return {
      id,
      cardId: choiceCardId(choice, id),
      text: requiredChoiceText(choice.text, "choice.text"),
      correct: choice.correct === true,
    };
  }), rng);
}

function choiceCardId(choice, choiceId) {
  if ("cardId" in choice) {
    return requiredChoiceText(choice.cardId, "choice.cardId");
  }
  for (const suffix of LEGACY_CHOICE_ID_SUFFIXES) {
    if (choiceId.endsWith(suffix) && choiceId.length > suffix.length) {
      return choiceId.slice(0, choiceId.length - suffix.length);
    }
  }
  throw new Error("choice.cardId is missing for choice " + choiceId);
}

function shuffleItems(items, rng = Math.random) {
  const shuffled = items.slice();
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomValue = rng();
    if (!Number.isFinite(randomValue)) {
      throw new Error("rng must return a finite number");
    }
    const swapIndex = Math.min(index, Math.max(0, Math.floor(randomValue * (index + 1))));
    const current = shuffled[index];
    shuffled[index] = shuffled[swapIndex];
    shuffled[swapIndex] = current;
  }
  return shuffled;
}

function requiredChoiceText(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(label + " must be a non-empty string");
  }
  return value;
}

async function openStudyDb() {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is not available");
  }
  return await new Promise((resolve, reject) => {
    const request = indexedDB.open(STUDY_DB_NAME, STUDY_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(REVIEW_STORE)) {
        const reviews = db.createObjectStore(REVIEW_STORE, { keyPath: "cardKey" });
        reviews.createIndex("byDeck", "deckId");
        reviews.createIndex("byDue", "dueAt");
      }
      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        const history = db.createObjectStore(HISTORY_STORE, { autoIncrement: true });
        history.createIndex("byDeck", "deckId");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readAllReviews() {
  const db = await openStudyDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(REVIEW_STORE, "readonly");
    const request = tx.objectStore(REVIEW_STORE).getAll();
    request.onsuccess = () => {
      db.close();
      resolve(request.result);
    };
    request.onerror = () => {
      db.close();
      reject(request.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function saveReview(review, grade, nowMs) {
  const db = await openStudyDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction([REVIEW_STORE, HISTORY_STORE], "readwrite");
    tx.objectStore(REVIEW_STORE).put(review);
    tx.objectStore(HISTORY_STORE).add({
      reviewedAt: nowMs,
      cardKey: review.cardKey,
      deckId: review.deckId,
      cardId: review.cardId,
      questionId: review.questionId,
      questionType: review.questionType,
      grade,
    });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function fetchStudyDecks() {
  const response = await fetch("/assets/study-decks.json", { credentials: "same-origin" });
  const body = await response.json();
  if (!response.ok) {
    throw new Error("学習デッキを読み込めませんでした");
  }
  if (!body || !Array.isArray(body.decks)) {
    throw new Error("学習デッキの形式が正しくありません");
  }
  return body.decks;
}

async function initStudy() {
  const dom = readStudyDom();
  const state = {
    decks: [],
    reviews: [],
    currentDeck: null,
    queue: [],
    currentChoices: [],
    lastAnsweredItem: null,
    sessionTotal: 0,
    completedCount: 0,
    sessionStats: { again: 0, good: 0 },
    isAnswering: false,
  };

  let serviceWorkerWarning = "";
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("/service-worker.js");
    } catch (error) {
      serviceWorkerWarning = "Service Worker の登録に失敗しました: " + errorMessage(error);
    }
  } else {
    serviceWorkerWarning = "Service Worker に未対応のため、オフライン学習は使えません";
  }

  dom.backToDecks.addEventListener("click", () => showDecks(dom, state));
  dom.summaryBack.addEventListener("click", () => showDecks(dom, state));
  dom.nextCard.addEventListener("click", () => renderCurrentCard(dom, state));
  dom.repeatCard.addEventListener("click", () => repeatLastQuestion(dom, state));

  setStudyStatus(dom, "読み込み中...");
  state.decks = await fetchStudyDecks();
  state.reviews = await readAllReviews();
  renderDeckList(dom, state);
  setStudyStatus(dom, serviceWorkerWarning, serviceWorkerWarning ? "warning" : "");
}

function readStudyDom() {
  return {
    app: document.getElementById("study-app"),
    deckView: document.getElementById("study-deck-view"),
    deckCount: document.getElementById("study-deck-count"),
    deckList: document.getElementById("study-deck-list"),
    sessionView: document.getElementById("study-session-view"),
    sessionTitle: document.getElementById("study-session-title"),
    progressLabel: document.getElementById("study-progress-label"),
    progressFill: document.getElementById("study-progress-fill"),
    lessonPanel: document.getElementById("study-lesson-panel"),
    cardFront: document.getElementById("study-card-front"),
    answerPanel: document.getElementById("study-answer-panel"),
    cardBack: document.getElementById("study-card-back"),
    examplePanel: document.getElementById("study-example-panel"),
    exampleCode: document.getElementById("study-card-example-code"),
    exampleOutputBlock: document.getElementById("study-example-output-block"),
    exampleOutput: document.getElementById("study-card-example-output"),
    cardTags: document.getElementById("study-card-tags"),
    choicePanel: document.getElementById("study-choice-panel"),
    questionType: document.getElementById("study-question-type"),
    question: document.getElementById("study-question"),
    questionCodeBlock: document.getElementById("study-question-code-block"),
    questionCode: document.getElementById("study-question-code"),
    researchPanel: document.getElementById("study-research-panel"),
    researchTitle: document.getElementById("study-research-title"),
    researchList: document.getElementById("study-research-list"),
    choiceList: document.getElementById("study-choice-list"),
    resultPanel: document.getElementById("study-result-panel"),
    resultTitle: document.getElementById("study-result-title"),
    resultDetail: document.getElementById("study-result-detail"),
    answerDocsPanel: document.getElementById("study-answer-docs-panel"),
    answerDocsList: document.getElementById("study-answer-docs-list"),
    nextCard: document.getElementById("study-next-card"),
    repeatCard: document.getElementById("study-repeat-card"),
    summary: document.getElementById("study-summary"),
    summaryList: document.getElementById("study-summary-list"),
    summaryBack: document.getElementById("study-summary-back"),
    backToDecks: document.getElementById("study-back-to-decks"),
    status: document.getElementById("study-status"),
  };
}

function renderDeckList(dom, state) {
  const nowMs = Date.now();
  dom.deckCount.textContent = state.decks.length + "件";
  dom.deckList.textContent = "";
  for (const deck of state.decks) {
    dom.deckList.append(createDeckCard(deck, deckStats(deck, state.reviews, nowMs), () => startSession(dom, state, deck)));
  }
}

function createDeckCard(deck, stats, onStart) {
  const article = document.createElement("article");
  article.className = "study-deck-card";

  const header = document.createElement("div");
  header.className = "study-deck-header";
  const title = document.createElement("h3");
  title.className = "study-deck-title";
  title.textContent = deck.title;
  const description = document.createElement("p");
  description.className = "study-deck-description";
  description.textContent = deck.description;
  header.append(title, description);

  const metrics = document.createElement("div");
  metrics.className = "study-metric-row";
  metrics.append(
    metricItem("期限", stats.due),
    metricItem("新規", stats.newQuestions),
    metricItem("習得", stats.mastered)
  );

  const progress = document.createElement("div");
  progress.className = "study-progress-track";
  const fill = document.createElement("span");
  fill.className = "study-progress-fill";
  fill.style.width = stats.masteredPercent + "%";
  progress.append(fill);

  const button = document.createElement("button");
  button.className = "study-primary-button";
  button.type = "button";
  button.textContent = "学習する";
  button.addEventListener("click", onStart);

  article.append(header, metrics, progress, button);
  return article;
}

function metricItem(label, value) {
  const item = document.createElement("span");
  item.className = "study-metric";
  const labelEl = document.createElement("span");
  labelEl.textContent = label;
  const valueEl = document.createElement("strong");
  valueEl.textContent = String(value);
  item.append(labelEl, valueEl);
  return item;
}

function deckStats(deck, reviews, nowMs) {
  const questions = flattenStudyQuestions(deck);
  const reviewByQuestionId = new Map(reviews
    .filter((review) => review.deckId === deck.id && typeof review.questionId === "string")
    .map((review) => [review.questionId, review]));
  let due = 0;
  let newQuestions = 0;
  let mastered = 0;
  for (const item of questions) {
    const review = reviewByQuestionId.get(item.question.id);
    if (review) {
      if (Number(review.dueAt) <= nowMs) {
        due += 1;
      }
      if (Number(review.intervalDays) >= 21) {
        mastered += 1;
      }
    } else {
      newQuestions += 1;
    }
  }
  const masteredPercent = questions.length ? Math.round(mastered / questions.length * 100) : 0;
  return { due, newQuestions, mastered, masteredPercent };
}

function startSession(dom, state, deck) {
  const nowMs = Date.now();
  state.currentDeck = deck;
  state.queue = buildQueue(deck, state.reviews, nowMs, NEW_QUESTIONS_PER_SESSION, Math.random);
  state.currentChoices = [];
  state.lastAnsweredItem = null;
  state.sessionTotal = state.queue.length;
  state.completedCount = 0;
  state.sessionStats = { again: 0, good: 0 };
  state.isAnswering = false;
  dom.deckView.hidden = true;
  dom.sessionView.hidden = false;
  dom.summary.hidden = true;
  dom.sessionTitle.textContent = deck.title;
  if (typeof window !== "undefined") {
    window.scrollTo(0, 0);
  }
  if (!state.queue.length) {
    renderSessionComplete(dom, state, "今日の復習と新規カードはありません");
    return;
  }
  setStudyStatus(dom, "");
  renderCurrentCard(dom, state);
}

function showDecks(dom, state) {
  dom.sessionView.hidden = true;
  dom.deckView.hidden = false;
  dom.summary.hidden = true;
  state.currentChoices = [];
  state.lastAnsweredItem = null;
  state.currentDeck = null;
  state.queue = [];
  renderDeckList(dom, state);
  setStudyStatus(dom, "");
  if (typeof window !== "undefined") {
    window.scrollTo(0, 0);
  }
}

function renderCurrentCard(dom, state) {
  const item = state.queue[0];
  if (!item) {
    renderSessionComplete(dom, state, "");
    return;
  }
  dom.summary.hidden = true;
  state.lastAnsweredItem = null;
  dom.cardFront.textContent = "";
  dom.cardBack.textContent = "";
  dom.lessonPanel.hidden = true;
  dom.answerPanel.hidden = true;
  dom.choicePanel.hidden = false;
  dom.questionType.textContent = questionTypeLabel(item.question.type);
  dom.question.textContent = item.question.prompt;
  renderQuestionCode(dom, item.question);
  dom.resultPanel.hidden = true;
  dom.resultTitle.textContent = "";
  dom.resultDetail.textContent = "";
  dom.nextCard.hidden = true;
  dom.repeatCard.hidden = true;
  clearExample(dom);
  clearAnswerDocs(dom);
  dom.cardTags.textContent = "";
  state.currentChoices = buildChoices(item.question, 4, Math.random);
  renderResearchDocs(dom, state, item);
  renderChoices(dom, state);
  const currentNumber = state.completedCount + 1;
  dom.progressLabel.textContent = currentNumber + " / " + state.sessionTotal;
  dom.progressFill.style.width = state.sessionTotal ? Math.round(state.completedCount / state.sessionTotal * 100) + "%" : "0%";
}

function renderQuestionCode(dom, question) {
  if ("code" in question && question.code) {
    dom.questionCodeBlock.hidden = false;
    dom.questionCode.textContent = question.code;
    return;
  }
  clearQuestionCode(dom);
}

function clearQuestionCode(dom) {
  dom.questionCodeBlock.hidden = true;
  dom.questionCode.textContent = "";
}

function questionTypeLabel(type) {
  if (type === "choose-api") {
    return "用途";
  }
  if (type === "code-output") {
    return "出力";
  }
  if (type === "code-fill") {
    return "穴埋め";
  }
  if (type === "behavior") {
    return "挙動";
  }
  if (type === "compare") {
    return "比較";
  }
  throw new Error("Unknown study question type: " + type);
}

function renderExample(dom, card) {
  const example = splitStudyExample(card);
  if (!example.code) {
    clearExample(dom);
    return;
  }
  dom.examplePanel.hidden = false;
  dom.exampleCode.textContent = example.code;
  dom.exampleOutputBlock.hidden = !example.output;
  dom.exampleOutput.textContent = example.output;
}

function clearExample(dom) {
  dom.examplePanel.hidden = true;
  dom.exampleCode.textContent = "";
  dom.exampleOutputBlock.hidden = true;
  dom.exampleOutput.textContent = "";
}

function renderResearchDocs(dom, state, item) {
  const docs = docsForQuestion(state, item);
  renderDocLinks(dom.researchList, docs);
  dom.researchTitle.textContent = docs.length ? "公式ドキュメント" : "";
  dom.researchPanel.hidden = docs.length === 0;
}

function docsForQuestion(state, item) {
  if (!state.currentDeck) {
    throw new Error("study deck is not selected");
  }
  if (CHOICE_DOC_QUESTION_TYPES.has(item.question.type)) {
    return docsForChoiceCards(state.currentDeck, state.currentChoices);
  }
  return uniqueDocsForCards([item.card]);
}

function docsForChoiceCards(deck, choices) {
  const cards = [];
  for (const choice of choices) {
    cards.push(cardById(deck, choice.cardId));
  }
  return uniqueDocsForCards(cards);
}

function cardById(deck, cardId) {
  const normalizedCardId = requiredChoiceText(cardId, "choice.cardId");
  for (const card of deck.cards) {
    if (card.id === normalizedCardId) {
      return card;
    }
  }
  throw new Error("study choice card is missing: " + normalizedCardId);
}

function uniqueDocsForCards(cards) {
  const docs = [];
  const urls = new Set();
  for (const card of cards) {
    if (!Array.isArray(card.docs) || !card.docs.length) {
      return [];
    }
    for (const link of card.docs) {
      if (!link || typeof link !== "object" || Array.isArray(link)) {
        throw new Error("study card " + card.id + " doc must be an object");
      }
      const url = requiredChoiceText(link.url, "doc.url");
      if (urls.has(url)) {
        continue;
      }
      urls.add(url);
      docs.push({
        label: requiredChoiceText(link.label, "doc.label"),
        url,
        source: requiredChoiceText(link.source, "doc.source"),
      });
    }
  }
  return docs;
}

function renderDocLinks(list, docs) {
  clearElementChildren(list);
  for (const link of docs) {
    const anchor = document.createElement("a");
    anchor.className = "study-doc-link url-preview";
    anchor.setAttribute("href", link.url);
    anchor.setAttribute("target", "_blank");
    anchor.setAttribute("rel", "noopener noreferrer");
    anchor.setAttribute("aria-label", link.label + " の公式ドキュメントを別タブで開く");
    const content = document.createElement("div");
    const label = document.createElement("strong");
    label.textContent = link.label;
    const source = document.createElement("span");
    source.className = "study-doc-source";
    source.textContent = docLinkSubtitle(link);
    const mark = document.createElement("span");
    mark.className = "preview-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "W.";
    content.append(label, source);
    anchor.append(content, mark);
    list.append(anchor);
  }
}

function docLinkSubtitle(link) {
  const host = new URL(link.url).hostname;
  if (link.source === host) {
    return host;
  }
  return link.source + " / " + host;
}

function clearResearchDocs(dom) {
  dom.researchPanel.hidden = true;
  dom.researchTitle.textContent = "";
  clearElementChildren(dom.researchList);
}

function renderAnswerDocs(dom, card) {
  const docs = uniqueDocsForCards([card]);
  renderDocLinks(dom.answerDocsList, docs);
  dom.answerDocsPanel.hidden = docs.length === 0;
}

function clearAnswerDocs(dom) {
  dom.answerDocsPanel.hidden = true;
  clearElementChildren(dom.answerDocsList);
}

function splitStudyExample(card) {
  if (!card || typeof card !== "object" || !("example" in card) || !card.example) {
    return { code: "", output: "" };
  }
  let code = card.example;
  let output = "";
  if ("exampleOutput" in card && card.exampleOutput) {
    output = card.exampleOutput;
  } else {
    const outputMarker = " // ";
    const outputIndex = code.lastIndexOf(outputMarker);
    if (outputIndex !== -1) {
      output = code.slice(outputIndex + outputMarker.length).trim();
      code = code.slice(0, outputIndex).trimEnd();
    }
  }
  return { code, output };
}

function renderTags(dom, tags) {
  dom.cardTags.textContent = "";
  if (!Array.isArray(tags)) {
    return;
  }
  for (const tag of tags) {
    const item = document.createElement("span");
    item.className = "study-tag";
    item.textContent = tag;
    dom.cardTags.append(item);
  }
}

function renderChoices(dom, state) {
  clearElementChildren(dom.choiceList);
  for (const choice of state.currentChoices) {
    const button = document.createElement("button");
    button.className = "study-choice-button";
    button.type = "button";
    button.dataset.choiceId = choice.id;
    button.dataset.correct = choice.correct ? "true" : "false";
    button.textContent = choice.text;
    button.addEventListener("click", () => answerChoice(dom, state, choice).catch((error) => setStudyStatus(dom, errorMessage(error), "error")));
    dom.choiceList.append(button);
  }
  const firstChoice = dom.choiceList.children[0];
  if (firstChoice && typeof firstChoice.focus === "function") {
    firstChoice.focus();
  }
}

async function answerChoice(dom, state, choice) {
  if (state.isAnswering) {
    return;
  }
  const item = state.queue[0];
  if (!item || !state.currentDeck) {
    return;
  }
  state.isAnswering = true;
  const nowMs = Date.now();
  const grade = choice.correct ? "good" : "again";
  const correctText = correctChoiceText(item.question);
  try {
    if (item.practiceOnly) {
      state.queue.shift();
      state.lastAnsweredItem = { ...item };
      markChoices(dom, choice);
      renderAnsweredQuestion(dom, item, choice, correctText, "この練習では間隔を更新しません。");
      return;
    }
    const review = item.review || createDefaultReviewState(state.currentDeck.id, item.card.id, item.question.id, item.question.type, nowMs);
    const nextReview = scheduleReview(review, grade, nowMs);
    await saveReview(nextReview, grade, nowMs);
    state.queue.shift();
    const answeredItem = { ...item, review: nextReview, cardKey: nextReview.cardKey };
    state.lastAnsweredItem = answeredItem;
    if (!choice.correct) {
      requeueWrongQuestion(state, answeredItem);
    }
    replaceReview(state, nextReview);
    state.sessionStats[grade] += 1;
    state.completedCount += 1;
    markChoices(dom, choice);
    const resultDetail = choice.correct
      ? "次回は " + formatStudyDue(nextReview, nowMs) + " に出題します。"
      : "正解は「" + correctText + "」です。このセッション内でもう一度出題します。";
    renderAnsweredQuestion(dom, item, choice, correctText, resultDetail);
    dom.progressFill.style.width = state.sessionTotal ? Math.round(state.completedCount / state.sessionTotal * 100) + "%" : "0%";
  } finally {
    state.isAnswering = false;
  }
}

function correctChoiceText(question) {
  const correctChoice = question.choices.find((candidate) => candidate.correct === true);
  if (!correctChoice) {
    throw new Error("study question " + question.id + " must include a correct choice");
  }
  return correctChoice.text;
}

function requeueWrongQuestion(state, item) {
  const retryItem = { ...item };
  const insertIndex = Math.min(RETRY_INSERT_OFFSET, state.queue.length);
  state.queue.splice(insertIndex, 0, retryItem);
  state.sessionTotal += 1;
}

function repeatLastQuestion(dom, state) {
  if (!state.lastAnsweredItem) {
    return;
  }
  state.queue.unshift({ ...state.lastAnsweredItem, practiceOnly: true });
  renderCurrentCard(dom, state);
}

function renderAnsweredQuestion(dom, item, choice, correctText, resultDetail) {
  dom.cardFront.textContent = item.card.front;
  dom.cardBack.textContent = item.question.explanation;
  dom.lessonPanel.hidden = false;
  dom.answerPanel.hidden = false;
  renderAnswerExample(dom, item, correctText);
  renderAnswerDocs(dom, item.card);
  renderTags(dom, item.card.tags);
  dom.resultPanel.hidden = false;
  dom.resultTitle.textContent = choice.correct ? "正解" : "不正解";
  dom.resultDetail.textContent = resultDetail;
  dom.nextCard.hidden = false;
  dom.repeatCard.hidden = false;
  if (typeof dom.nextCard.focus === "function") {
    dom.nextCard.focus();
  }
}

function renderAnswerExample(dom, item, correctText) {
  if (item.question.type === "code-output") {
    dom.examplePanel.hidden = false;
    dom.exampleCode.textContent = item.question.code;
    dom.exampleOutputBlock.hidden = false;
    dom.exampleOutput.textContent = correctText;
    return;
  }
  renderExample(dom, item.card);
}

function markChoices(dom, selectedChoice) {
  const staticChoices = [];
  for (const button of dom.choiceList.children) {
    const item = document.createElement("span");
    item.className = button.className + " study-choice-static";
    item.dataset.choiceId = button.dataset.choiceId;
    item.dataset.correct = button.dataset.correct;
    item.textContent = button.textContent;
    if (item.dataset.correct === "true") {
      item.dataset.state = "correct";
    }
    if (!selectedChoice.correct && item.dataset.choiceId === selectedChoice.id) {
      item.dataset.state = "wrong";
    }
    staticChoices.push(item);
  }
  clearElementChildren(dom.choiceList);
  dom.choiceList.append(...staticChoices);
}

function formatStudyDue(review, nowMs) {
  const waitMs = Math.max(0, Number(review.dueAt) - nowMs);
  if (waitMs < DAY_MS) {
    return Math.max(1, Math.ceil(waitMs / 60000)) + "分後";
  }
  return Math.max(1, Math.ceil(waitMs / DAY_MS)) + "日後";
}

function replaceReview(state, review) {
  state.reviews = state.reviews.filter((item) => item.cardKey !== review.cardKey);
  state.reviews.push(review);
}

function renderSessionComplete(dom, state, message) {
  dom.cardFront.textContent = "セッション完了";
  dom.cardBack.textContent = message;
  dom.lessonPanel.hidden = false;
  dom.answerPanel.hidden = !message;
  clearExample(dom);
  dom.cardTags.textContent = "";
  dom.choicePanel.hidden = true;
  dom.questionType.textContent = "";
  dom.question.textContent = "";
  clearQuestionCode(dom);
  clearResearchDocs(dom);
  clearElementChildren(dom.choiceList);
  clearAnswerDocs(dom);
  dom.resultPanel.hidden = true;
  dom.resultTitle.textContent = "";
  dom.resultDetail.textContent = "";
  dom.nextCard.hidden = true;
  dom.repeatCard.hidden = true;
  dom.progressLabel.textContent = state.sessionTotal + " / " + state.sessionTotal;
  dom.progressFill.style.width = "100%";
  dom.summary.hidden = false;
  dom.summaryList.textContent = "";
  dom.summaryList.append(
    summaryItem("正解", state.sessionStats.good),
    summaryItem("不正解", state.sessionStats.again)
  );
  setStudyStatus(dom, message);
}

function clearElementChildren(element) {
  element.textContent = "";
  if (typeof element.replaceChildren === "function") {
    element.replaceChildren();
    return;
  }
  if (Array.isArray(element.children)) {
    element.children.length = 0;
    element.innerHTML = "";
  }
}

function summaryItem(label, value) {
  const item = document.createElement("span");
  item.className = "study-summary-item";
  const labelEl = document.createElement("span");
  labelEl.textContent = label;
  const valueEl = document.createElement("strong");
  valueEl.textContent = String(value);
  item.append(labelEl, valueEl);
  return item;
}

function setStudyStatus(dom, text, state = "") {
  dom.status.dataset.state = state;
  dom.status.textContent = text;
}

function errorMessage(error) {
  return error instanceof Error ? error.message : "学習データを処理できませんでした";
}

if (typeof document !== "undefined" && document.getElementById("study-app")) {
  initStudy().catch((error) => {
    const status = document.getElementById("study-status");
    if (status) {
      status.dataset.state = "error";
      status.textContent = errorMessage(error);
    }
  });
}`;

const SERVICE_WORKER_JS = `const DB_NAME = "career-vault-capture";
const STORE_NAME = "shares";
const SHARE_TTL_MS = 10 * 60 * 1000;
const SHARE_MAX_TEXT_LENGTH = 1500;
const STUDY_CACHE = "capture-study-cache-v3";
const STUDY_CACHE_PREFIX = "capture-study-cache-";
const PRECACHE_PATHS = [
  "/study",
  "/assets/capture.css",
  "/assets/study.js",
  "/assets/study-decks.json",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    await self.skipWaiting();
    await precacheStudyAssets();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith(STUDY_CACHE_PREFIX) && name !== STUDY_CACHE)
      .map((name) => caches.delete(name)));
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname === "/share") {
    event.respondWith(handleShare(event.request));
    return;
  }
  if (event.request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }
  if (isStudyCacheRequest(url)) {
    event.respondWith(staleWhileRevalidate(event));
    return;
  }
  if (url.pathname === "/" && url.search === "") {
    event.respondWith(networkFirstWithFallback(event.request));
  }
});

function isStudyCacheRequest(url) {
  return url.pathname === "/study" || PRECACHE_PATHS.includes(url.pathname);
}

async function precacheStudyAssets() {
  const cache = await caches.open(STUDY_CACHE);
  await Promise.allSettled(PRECACHE_PATHS.map(async (path) => {
    const request = new Request(path, { cache: "reload" });
    const response = await fetch(request);
    if (response.ok && !response.redirected) {
      await cache.put(request, response.clone());
    }
  }));
}

async function staleWhileRevalidate(event) {
  const cached = await caches.match(event.request);
  const networkPromise = updateStudyCache(event.request);
  event.waitUntil(networkPromise.then(() => undefined).catch(() => undefined));
  if (cached) {
    return cached;
  }
  return await networkPromise;
}

async function updateStudyCache(request) {
  const response = await fetch(request);
  if (response.ok && !response.redirected) {
    const cache = await caches.open(STUDY_CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirstWithFallback(request) {
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected) {
      const cache = await caches.open(STUDY_CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }
    throw error;
  }
}

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (_error) {
      payload = { title: "自己理解質問", body: event.data.text() };
    }
  }
  const title = payload.title || "自己理解質問";
  const options = {
    body: payload.body || "新しい質問を追加しました",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: {
      url: payload.url || "/self-understanding",
    },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data && event.notification.data.url ? event.notification.data.url : "/self-understanding", self.location.origin).toString();
  event.waitUntil((async () => {
    const clientList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientList) {
      if (client.url === targetUrl && "focus" in client) {
        return client.focus();
      }
    }
    return self.clients.openWindow(targetUrl);
  })());
});

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: "share_id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveShare(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function handleShare(request) {
  try {
    const form = await request.formData();
    const now = Date.now();
    const shareId = crypto.randomUUID();
    const record = {
      share_id: shareId,
      title: String(form.get("title") || ""),
      text: String(form.get("text") || ""),
      url: String(form.get("url") || ""),
      created_at: now,
      expires_at: now + SHARE_TTL_MS,
    };
    if (record.title.length + record.text.length + record.url.length > SHARE_MAX_TEXT_LENGTH) {
      return Response.redirect(new URL("/?share_error=too_large", request.url), 303);
    }
    await saveShare(record);
    return Response.redirect(new URL("/share?share_id=" + encodeURIComponent(shareId), request.url), 303);
  } catch (_error) {
    return Response.redirect(new URL("/?share_error=storage", request.url), 303);
  }
}`;

export function createHandler(options = {}) {
  const verifyAccessJwt = options.verifyAccessJwt || verifyCloudflareAccessJwt;
  const writeCapture = options.writeCapture || writeCaptureToGitHub;
  const fetchUrlTitle = options.fetchUrlTitle || fetchUrlTitleFromUrl;
  const readVaultFile = options.readVaultFile || readVaultFileFromGitHub;
  const updateVaultFile = options.updateVaultFile || updateVaultFileOnGitHub;
  const listVaultFiles = options.listVaultFiles || listVaultFilesFromGitHub;
  const now = options.now || (() => new Date());
  const createId = options.createId || createRandomId;
  const createNonce = options.createNonce || createNonceValue;

  return async function handleRequest(request, env, ctx) {
    try {
      const url = new URL(request.url);
      const publicPwaAsset = publicPwaAssetResponse(request, url);
      if (publicPwaAsset) {
        return publicPwaAsset;
      }

      await verifyAccessJwt(request, env);

      if (request.method === "GET" && url.pathname === "/") {
        const shareError = shareErrorMessage(url.searchParams.get("share_error"));
        return htmlResponse(renderPage({
          title: url.searchParams.get("title") || "",
          url: url.searchParams.get("url") || "",
          error: shareError,
        }));
      }
      if (request.method === "GET" && url.pathname === "/share") {
        const nonce = createNonce();
        const cookie = await createRouteContextCookie(env, now(), nonce);
        return htmlResponse(renderPage({
          routeNonce: nonce,
          embedded: url.searchParams.get("embed") === "1",
        }), 200, { "Set-Cookie": cookie });
      }
      if (request.method === "POST" && url.pathname === "/share") {
        return await handleSharePost(request, env, { now, createNonce });
      }
      if (request.method === "POST" && url.pathname === "/api/capture") {
        return await handleCapture(request, env, { writeCapture, fetchUrlTitle, now, createId }, ctx);
      }
      if (request.method === "GET" && url.pathname === "/self-understanding") {
        return htmlResponse(renderSelfUnderstandingPage({ embedded: url.searchParams.get("embed") === "1" }));
      }
      if (request.method === "GET" && url.pathname === "/memos") {
        return htmlResponse(renderMemosPage({ embedded: url.searchParams.get("embed") === "1" }));
      }
      if (request.method === "GET" && url.pathname === "/answers") {
        return htmlResponse(renderAnswersPage({ embedded: url.searchParams.get("embed") === "1" }));
      }
      if (request.method === "GET" && url.pathname === "/study") {
        return htmlResponse(renderStudyPage({ embedded: url.searchParams.get("embed") === "1" }));
      }
      if (request.method === "GET" && url.pathname === "/api/captures") {
        return await handleCaptureList(env, { listVaultFiles, readVaultFile }, url.searchParams);
      }
      if (request.method === "GET" && url.pathname === "/api/captures/detail") {
        return await handleCaptureDetail(env, { readVaultFile }, url.searchParams);
      }
      if (request.method === "POST" && url.pathname === "/api/captures/status") {
        return await handleCaptureStatusUpdate(request, env, { readVaultFile, updateVaultFile });
      }
      if (request.method === "GET" && url.pathname === "/api/self-understanding/questions") {
        return await handleSelfUnderstandingQuestions(env, { readVaultFile });
      }
      if (request.method === "POST" && url.pathname === "/api/self-understanding/answers") {
        return await handleSelfUnderstandingAnswer(request, env, { readVaultFile, updateVaultFile, now });
      }
      if (request.method === "GET" && url.pathname === "/api/self-understanding/insights") {
        return await handleSelfUnderstandingInsights(env, { readVaultFile, now });
      }
      if (request.method === "POST" && url.pathname === "/api/self-understanding/generation-jobs") {
        return await handleQuestionGenerationJobCreate(request, env, { readVaultFile, updateVaultFile, now, createId });
      }
      if (request.method === "GET" && url.pathname.startsWith("/api/self-understanding/generation-jobs/")) {
        const jobId = decodeURIComponent(url.pathname.slice("/api/self-understanding/generation-jobs/".length));
        return await handleQuestionGenerationJobStatus(env, { readVaultFile }, jobId);
      }
      if (request.method === "GET" && url.pathname === "/api/notifications/config") {
        return handleNotificationConfig(env);
      }
      if (request.method === "POST" && url.pathname === "/api/notifications/subscriptions") {
        return await handleNotificationSubscription(request, env, { readVaultFile, updateVaultFile, now });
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

function publicPwaAssetResponse(request, url) {
  if (request.method !== "GET") {
    return null;
  }
  if (url.pathname === "/manifest.webmanifest") {
    return manifestResponse();
  }
  if (url.pathname === "/service-worker.js") {
    return textResponse(SERVICE_WORKER_JS, "text/javascript; charset=utf-8", 200, {
      "Cache-Control": "no-store",
    });
  }
  if (url.pathname === "/assets/capture.css") {
    return textResponse(PAGE_CSS, "text/css; charset=utf-8");
  }
  if (url.pathname === "/assets/capture.js") {
    return textResponse(PAGE_JS, "text/javascript; charset=utf-8");
  }
  if (url.pathname === "/assets/self-understanding.js") {
    return textResponse(SELF_UNDERSTANDING_JS, "text/javascript; charset=utf-8");
  }
  if (url.pathname === "/assets/memos.js") {
    return textResponse(MEMOS_JS, "text/javascript; charset=utf-8");
  }
  if (url.pathname === "/assets/answers.js") {
    return textResponse(ANSWERS_JS, "text/javascript; charset=utf-8");
  }
  if (url.pathname === "/assets/study.js") {
    return textResponse(STUDY_JS, "text/javascript; charset=utf-8");
  }
  if (url.pathname === "/assets/study-decks.json") {
    return textResponse(STUDY_DECKS_JSON, "application/json; charset=utf-8");
  }
  if (url.pathname === "/favicon.svg") {
    return textResponse(FAVICON_SVG, "image/svg+xml; charset=utf-8");
  }
  if (url.pathname === "/icons/icon-192.png") {
    return binaryResponse(base64ToBytes(ICON_192_BASE64), "image/png");
  }
  if (url.pathname === "/icons/icon-512.png") {
    return binaryResponse(base64ToBytes(ICON_512_BASE64), "image/png");
  }
  return null;
}

async function handleSharePost(request, env, options) {
  validateOriginIfPresent(request, env);
  const contentType = request.headers.get("content-type") || "";
  if (!FORM_CONTENT_TYPE_RE.test(contentType)) {
    return htmlResponse(renderPage({ error: "共有形式が正しくありません" }), 415);
  }
  const bodyText = await readLimitedRequestText(request, MAX_BODY_BYTES);
  const form = new URLSearchParams(bodyText);
  const share = {
    title: form.get("title") || "",
    text: form.get("text") || "",
    url: form.get("url") || "",
  };
  if (share.title.length + share.text.length + share.url.length > MAX_SHARE_TEXT_LENGTH) {
    return htmlResponse(renderPage({ error: "共有内容が長すぎます" }), 400);
  }
  const nonce = options.createNonce();
  const cookie = await createRouteContextCookie(env, options.now(), nonce);
  return htmlResponse(
    renderPage({
      title: share.title,
      text: share.text,
      url: share.url,
      routeNonce: nonce,
    }),
    200,
    { "Set-Cookie": cookie },
  );
}

async function handleCapture(request, env, options) {
  const timings = [];
  const startedAt = performance.now();
  enforcePostRequest(request, env);
  timings.push(["guard", performance.now() - startedAt]);

  const parseStartedAt = performance.now();
  const payload = await readJsonPayload(request);
  const capture = normalizeCapturePayload(payload);
  const sourceContext = await resolveCaptureSource(request, env, capture.routeNonce, options.now);
  timings.push(["parse", performance.now() - parseStartedAt]);

  const renderStartedAt = performance.now();
  const createdAt = options.now();
  const id = options.createId();
  const prepared = await prepareCaptureFile({
    capture: { ...capture, source: sourceContext.source },
    createdAt,
    id,
    fetchUrlTitle: options.fetchUrlTitle,
  });
  timings.push(["render", performance.now() - renderStartedAt]);

  const writeStartedAt = performance.now();
  const commitSha = await options.writeCapture({ env, path: prepared.path, content: prepared.content });
  timings.push(["github", performance.now() - writeStartedAt]);

  const headers = timingHeaders(timings, startedAt);
  if (sourceContext.clearCookie) {
    headers["Set-Cookie"] = clearRouteContextCookie();
  }
  return jsonResponse(
    {
      ok: true,
      path: prepared.path,
      title: prepared.capture.title,
      target: prepared.capture.target,
      source: prepared.capture.source,
      commitSha,
    },
    201,
    headers,
  );
}

async function handleSelfUnderstandingQuestions(env, options) {
  const timings = [];
  const startedAt = performance.now();
  const stateStartedAt = performance.now();
  const state = await loadSelfUnderstandingState({ env, readVaultFile: options.readVaultFile });
  timings.push(["vault", performance.now() - stateStartedAt]);
  return jsonResponse(selfUnderstandingQuestionState(state), 200, timingHeaders(timings, startedAt));
}

async function handleSelfUnderstandingAnswer(request, env, options) {
  const timings = [];
  const startedAt = performance.now();
  enforcePostRequest(request, env);
  const parseStartedAt = performance.now();
  const payload = normalizeSelfUnderstandingAnswerPayload(await readJsonPayload(request));
  timings.push(["parse", performance.now() - parseStartedAt]);
  const answerStartedAt = performance.now();
  const result = await appendSelfUnderstandingAnswer({
    env,
    questionId: payload.questionId,
    answer: payload.answer,
    answeredAt: options.now(),
    readVaultFile: options.readVaultFile,
    updateVaultFile: options.updateVaultFile,
    timings,
  });
  timings.push(["answer", performance.now() - answerStartedAt]);
  return jsonResponse({ ok: true, ...result, answer: payload.answer }, 201, timingHeaders(timings, startedAt));
}

async function handleQuestionGenerationJobCreate(request, env, options) {
  enforcePostRequest(request, env);
  await readJsonPayload(request);
  const jobsFile = await options.readVaultFile({ env, path: GENERATION_JOBS_PATH });
  const jobs = parseGenerationJobs(jobsFile.content);
  const activeJob = newestActiveJob(jobs);
  if (activeJob) {
    throw new CaptureError(409, "Generation job already queued");
  }
  const requestedAt = options.now();
  const parts = formatTokyoParts(requestedAt);
  const jobId = `QG-${parts.year}${parts.month}${parts.day}-${options.createId().slice(0, 6)}`;
  const row = [
    jobId,
    "queued",
    requestedAt.toISOString(),
    "",
    "",
    "質問生成待ち",
  ];
  const content = appendMarkdownTableRow(
    jobsFile.exists ? jobsFile.content : GENERATION_JOBS_HEADER,
    row,
    GENERATION_JOBS_HEADER,
  );
  const commitSha = await options.updateVaultFile({
    env,
    path: GENERATION_JOBS_PATH,
    content,
    sha: jobsFile.sha,
    message: `self-understanding: queue generation ${jobId}`,
  });
  return jsonResponse({ ok: true, jobId, status: "queued", commitSha }, 201);
}

async function handleQuestionGenerationJobStatus(env, options, jobId) {
  if (!jobId) {
    throw new CaptureError(404, "Generation job not found");
  }
  const jobsFile = await options.readVaultFile({ env, path: GENERATION_JOBS_PATH });
  const job = parseGenerationJobs(jobsFile.content).find((item) => item.id === jobId);
  if (!job) {
    throw new CaptureError(404, "Generation job not found");
  }
  return jsonResponse({ job });
}

function handleNotificationConfig(env) {
  return jsonResponse({ publicKey: typeof env.VAPID_PUBLIC_KEY === "string" ? env.VAPID_PUBLIC_KEY : "" });
}

async function handleNotificationSubscription(request, env, options) {
  enforcePostRequest(request, env);
  const payload = normalizeNotificationSubscriptionPayload(await readJsonPayload(request));
  const subscriptionsFile = await options.readVaultFile({ env, path: NOTIFICATION_SUBSCRIPTIONS_PATH });
  const createdAt = options.now().toISOString();
  const subscriptionId = await sha256Hex(payload.endpoint);
  const row = [
    subscriptionId,
    createdAt,
    payload.endpoint,
    payload.keys.p256dh,
    payload.keys.auth,
    payload.expirationTime,
    "active",
  ];
  const content = upsertNotificationSubscription(
    subscriptionsFile.exists ? subscriptionsFile.content : NOTIFICATION_SUBSCRIPTIONS_HEADER,
    row,
  );
  const commitSha = await options.updateVaultFile({
    env,
    path: NOTIFICATION_SUBSCRIPTIONS_PATH,
    content,
    sha: subscriptionsFile.sha,
    message: "self-understanding: save notification subscription",
  });
  return jsonResponse({ ok: true, commitSha }, 201);
}

async function handleCaptureList(env, options, searchParams) {
  const timings = [];
  const startedAt = performance.now();
  const filterStartedAt = performance.now();
  const filters = normalizeCaptureListFilters(searchParams);
  const cursor = normalizeCaptureListCursor(searchParams);
  timings.push(["filter", performance.now() - filterStartedAt]);
  const treeStartedAt = performance.now();
  const allPaths = await options.listVaultFiles({ env, roots: CAPTURE_LIST_ROOTS });
  timings.push(["github-tree", performance.now() - treeStartedAt]);
  const pathStartedAt = performance.now();
  const candidatePaths = allPaths
    .filter((path) => isCaptureMarkdownPath(path))
    .filter((path) => capturePathMatchesFilters(path, filters))
    .sort((left, right) => right.localeCompare(left));
  const paths = candidatePaths.slice(cursor, cursor + MAX_CAPTURE_PAGE_FILES);
  timings.push(["paths", performance.now() - pathStartedAt]);
  const contentStartedAt = performance.now();
  const files = await Promise.all(paths.map(async (path) => {
    const file = await options.readVaultFile({ env, path });
    if (!file.exists) {
      throw new CaptureError(502, "Capture file disappeared");
    }
    return parseCaptureFile({ path, sha: file.sha, content: file.content, includeBody: false });
  }));
  timings.push(["github-content", performance.now() - contentStartedAt]);
  const items = files
    .filter((item) => captureMatchesFilters(item, filters))
    .sort((left, right) => String(right.capturedAt).localeCompare(String(left.capturedAt)));
  const nextOffset = cursor + paths.length;
  return jsonResponse({
    items,
    total: items.length,
    scanned: paths.length,
    nextCursor: nextOffset < candidatePaths.length ? String(nextOffset) : "",
    capped: nextOffset < candidatePaths.length,
  }, 200, timingHeaders(timings, startedAt));
}

async function handleCaptureDetail(env, options, searchParams) {
  const timings = [];
  const startedAt = performance.now();
  const path = normalizeCapturePath(searchParams.get("path") || "");
  const readStartedAt = performance.now();
  const file = await options.readVaultFile({ env, path });
  timings.push(["github-content", performance.now() - readStartedAt]);
  if (!file.exists) {
    throw new CaptureError(404, "Capture not found");
  }
  const parseStartedAt = performance.now();
  const item = parseCaptureFile({ path, sha: file.sha, content: file.content, includeBody: true });
  timings.push(["parse", performance.now() - parseStartedAt]);
  return jsonResponse({
    item,
  }, 200, timingHeaders(timings, startedAt));
}

async function handleCaptureStatusUpdate(request, env, options) {
  enforcePostRequest(request, env);
  const payload = normalizeCaptureStatusPayload(await readJsonPayload(request));
  const file = await options.readVaultFile({ env, path: payload.path });
  if (!file.exists) {
    throw new CaptureError(404, "Capture not found");
  }
  parseCaptureFile({ path: payload.path, sha: file.sha, content: file.content, includeBody: false });
  const content = replaceCaptureFrontmatterStatus(file.content, payload.status);
  const commitSha = await options.updateVaultFile({
    env,
    path: payload.path,
    content,
    sha: file.sha,
    message: payload.status === "done" ? `capture: mark done ${payload.path}` : `capture: reopen ${payload.path}`,
  });
  return jsonResponse({ ok: true, path: payload.path, status: payload.status, commitSha });
}

async function handleSelfUnderstandingInsights(env, options) {
  const state = await loadSelfUnderstandingState({ env, readVaultFile: options.readVaultFile });
  return jsonResponse(buildSelfUnderstandingInsights(state, options.now()));
}

function normalizeCaptureListFilters(searchParams) {
  const status = searchParams.get("status") || "all";
  const target = searchParams.get("target") || "all";
  const dateFrom = searchParams.get("date_from") || "";
  const dateTo = searchParams.get("date_to") || "";
  if (!["all", "inbox", "done"].includes(status)) {
    throw new CaptureError(400, "status is invalid");
  }
  if (!["all", "journal", "knowledge"].includes(target)) {
    throw new CaptureError(400, "target is invalid");
  }
  if (dateFrom && !isIsoDate(dateFrom)) {
    throw new CaptureError(400, "date_from is invalid");
  }
  if (dateTo && !isIsoDate(dateTo)) {
    throw new CaptureError(400, "date_to is invalid");
  }
  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw new CaptureError(400, "date range is invalid");
  }
  return { status, target, dateFrom, dateTo };
}

function normalizeCaptureListCursor(searchParams) {
  const value = searchParams.get("cursor") || "0";
  if (!/^\d+$/.test(value)) {
    throw new CaptureError(400, "cursor is invalid");
  }
  const cursor = Number(value);
  if (!Number.isSafeInteger(cursor)) {
    throw new CaptureError(400, "cursor is invalid");
  }
  return cursor;
}

function normalizeCaptureStatusPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new CaptureError(400, "Request body must be an object");
  }
  const allowedFields = new Set(["path", "status"]);
  for (const field of Object.keys(payload)) {
    if (!allowedFields.has(field)) {
      throw new CaptureError(400, `${field} is not supported`);
    }
  }
  const path = normalizeCapturePath(optionalString(payload.path, "path"));
  const status = optionalString(payload.status, "status").trim();
  if (status !== "inbox" && status !== "done") {
    throw new CaptureError(400, "status is invalid");
  }
  return { path, status };
}

function normalizeCapturePath(value) {
  const path = String(value || "").trim();
  if (!path) {
    throw new CaptureError(400, "path is required");
  }
  if (path.includes("..") || path.startsWith("/") || path.includes("\\")) {
    throw new CaptureError(400, "path is invalid");
  }
  if (!isCaptureMarkdownPath(path)) {
    throw new CaptureError(400, "path is not a capture");
  }
  return path;
}

function isCaptureMarkdownPath(path) {
  return path.endsWith(".md") && CAPTURE_LIST_ROOTS.some((root) => path.startsWith(root));
}

function capturePathMatchesFilters(path, filters) {
  const target = captureTargetFromPath(path);
  if (filters.target !== "all" && target !== filters.target) {
    return false;
  }
  const date = captureDateFromPath(path);
  if (date && filters.dateFrom && date < filters.dateFrom) {
    return false;
  }
  if (date && filters.dateTo && date > filters.dateTo) {
    return false;
  }
  return true;
}

function captureTargetFromPath(path) {
  if (path.startsWith("03_journal/inbox/")) {
    return "journal";
  }
  if (path.startsWith("04_knowledge/inbox/")) {
    return "knowledge";
  }
  throw new CaptureError(500, "Capture path target is invalid");
}

function captureDateFromPath(path) {
  const match = path.match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
}

function captureMatchesFilters(item, filters) {
  if (filters.status !== "all" && item.status !== filters.status) {
    return false;
  }
  if (filters.target !== "all" && item.target !== filters.target) {
    return false;
  }
  if (filters.dateFrom && item.date < filters.dateFrom) {
    return false;
  }
  if (filters.dateTo && item.date > filters.dateTo) {
    return false;
  }
  return true;
}

function isIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function normalizeSelfUnderstandingAnswerPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new CaptureError(400, "Request body must be an object");
  }
  const allowedFields = new Set(["questionId", "answer"]);
  for (const field of Object.keys(payload)) {
    if (!allowedFields.has(field)) {
      throw new CaptureError(400, `${field} is not supported`);
    }
  }
  const questionId = optionalString(payload.questionId, "questionId").trim();
  const answer = optionalString(payload.answer, "answer").trim();
  if (!questionId) {
    throw new CaptureError(400, "questionId is required");
  }
  if (!/^SQ-\d{8}-\d{3}$/.test(questionId)) {
    throw new CaptureError(400, "questionId is invalid");
  }
  if (!SELF_UNDERSTANDING_ANSWER_VALUES.has(answer)) {
    throw new CaptureError(400, "answer is invalid");
  }
  return { questionId, answer };
}

function normalizeNotificationSubscriptionPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new CaptureError(400, "Request body must be an object");
  }
  const endpoint = optionalString(payload.endpoint, "endpoint").trim();
  if (!endpoint || endpoint.length > MAX_URL_LENGTH) {
    throw new CaptureError(400, "endpoint is invalid");
  }
  normalizeHttpUrl(endpoint, "endpoint");
  const keys = payload.keys;
  if (!keys || typeof keys !== "object" || Array.isArray(keys)) {
    throw new CaptureError(400, "keys is required");
  }
  const p256dh = optionalString(keys.p256dh, "p256dh").trim();
  const auth = optionalString(keys.auth, "auth").trim();
  if (!p256dh || !auth) {
    throw new CaptureError(400, "subscription keys are required");
  }
  const expirationTime = payload.expirationTime === null || payload.expirationTime === undefined
    ? ""
    : String(payload.expirationTime).trim();
  if (expirationTime.includes("|") || expirationTime.includes("\n") || expirationTime.includes("\r")) {
    throw new CaptureError(400, "expirationTime is invalid");
  }
  return { endpoint, keys: { p256dh, auth }, expirationTime };
}

export async function appendSelfUnderstandingAnswer({
  env,
  questionId,
  answer,
  answeredAt,
  readVaultFile,
  updateVaultFile,
  timings,
}) {
  const stateStartedAt = performance.now();
  const state = await loadSelfUnderstandingState({ env, readVaultFile });
  if (timings) {
    timings.push(["vault-read", performance.now() - stateStartedAt]);
  }
  const question = state.questions.find((item) => item.id === questionId && item.status === "queued");
  if (!question) {
    throw new CaptureError(404, "Question not found");
  }
  if (state.answeredIds.has(questionId)) {
    throw new CaptureError(409, "Question already answered");
  }

  const logFile = state.logFile;
  const parts = formatTokyoParts(answeredAt);
  const answeredDate = `${parts.year}-${parts.month}-${parts.day}`;
  const row = [
    question.id,
    answeredDate,
    question.domain,
    question.axis,
    question.poleA,
    question.poleB,
    answer,
    question.questionIntent,
    question.sourceContext,
  ];
  const renderStartedAt = performance.now();
  const content = appendMarkdownTableRow(
    logFile.exists ? logFile.content : SELF_UNDERSTANDING_HEADER,
    row,
    SELF_UNDERSTANDING_HEADER,
  );
  if (timings) {
    timings.push(["render-log", performance.now() - renderStartedAt]);
  }
  const writeStartedAt = performance.now();
  const commitSha = await updateVaultFile({
    env,
    path: QUESTION_LOG_PATH,
    content,
    sha: logFile.sha,
    message: `self-understanding: answer ${question.id}`,
  });
  if (timings) {
    timings.push(["github-write", performance.now() - writeStartedAt]);
  }
  const nextStateStartedAt = performance.now();
  const updatedState = buildSelfUnderstandingState({
    bankFile: state.bankFile,
    catalogFile: state.catalogFile,
    traitFile: state.traitFile,
    logFile: {
      exists: true,
      sha: logFile.sha,
      content,
    },
    jobsFile: state.jobsFile,
  });
  if (timings) {
    timings.push(["next-state", performance.now() - nextStateStartedAt]);
  }
  return {
    questionId: question.id,
    commitSha,
    questionState: selfUnderstandingQuestionState(updatedState),
  };
}

async function loadSelfUnderstandingState({ env, readVaultFile }) {
  const [bankFile, catalogFile, traitFile, logFile, jobsFile] = await Promise.all([
    readVaultFile({ env, path: QUESTION_BANK_PATH }),
    readVaultFile({ env, path: ANALYSIS_AXIS_CATALOG_PATH }),
    readVaultFile({ env, path: TRAIT_CATALOG_PATH }),
    readVaultFile({ env, path: QUESTION_LOG_PATH }),
    readVaultFile({ env, path: GENERATION_JOBS_PATH }),
  ]);
  return buildSelfUnderstandingState({ bankFile, catalogFile, traitFile, logFile, jobsFile });
}

function buildSelfUnderstandingState({ bankFile, catalogFile, traitFile, logFile, jobsFile }) {
  const analysisCatalog = parseAnalysisCatalog(catalogFile.content);
  const analysisIndex = buildAnalysisCatalogIndex(analysisCatalog);
  const traitCatalog = parseTraitCatalog(traitFile.content);
  const traitIndex = buildTraitCatalogIndex(traitCatalog);
  const questions = parseQuestionBank(bankFile.content);
  for (const question of questions) {
    const axis = validateQuestionAnalysisRefs(question, analysisIndex);
    const traitAxis = validateQuestionTraitRefs(question, traitIndex);
    question.analysisAxisLabel = axis.label;
    question.categoryId = axis.categoryId;
    question.categoryLabel = axis.categoryLabel;
    question.traitAxisLabel = traitAxis.label;
    question.traitPoleALabel = traitAxis.poleALabel;
    question.traitPoleBLabel = traitAxis.poleBLabel;
  }
  const answerRows = parseAnswerLog(logFile.content);
  const evidenceAnswerRows = answerRows.filter((row) => isAgreeDisagreeAnswer(row));
  const answeredIds = new Set(evidenceAnswerRows.map((row) => row.id));
  const queuedQuestions = questions.filter((question) => question.status === "queued");
  const remainingQuestions = queuedQuestions.filter((question) => !answeredIds.has(question.id));
  return {
    bankFile,
    catalogFile,
    traitFile,
    analysisCatalog,
    analysisIndex,
    traitCatalog,
    traitIndex,
    questions,
    logFile,
    jobsFile,
    answerRows,
    evidenceAnswerRows,
    answeredIds,
    remainingQuestions,
    remaining: {
      total: remainingQuestions.length,
      trunk: remainingQuestions.filter((question) => question.coverageRole === "trunk").length,
      branch: remainingQuestions.filter((question) => question.coverageRole === "branch").length,
    },
    progress: {
      answered: queuedQuestions.filter((question) => answeredIds.has(question.id)).length,
      total: queuedQuestions.length,
    },
    activeJob: newestActiveJob(parseGenerationJobs(jobsFile.content)),
  };
}

function selfUnderstandingQuestionState(state) {
  return {
    question: state.remainingQuestions[0] || null,
    remaining: state.remaining,
    progress: state.progress,
    activeJob: state.activeJob,
  };
}

function buildSelfUnderstandingInsights(state, now) {
  const questionsById = new Map(state.questions.map((question) => [question.id, question]));
  const evidenceAnswerRows = state.evidenceAnswerRows || state.answerRows.filter((row) => isAgreeDisagreeAnswer(row));
  const answers = evidenceAnswerRows.map((answer, index) => enrichAnswerInsight(
    answer,
    questionsById.get(answer.id),
    state.analysisIndex,
    state.traitIndex,
    index,
  ));
  const distribution = { A2: 0, A1: 0, N0: 0, B1: 0, B2: 0 };
  for (const answer of answers) {
    distribution[answer.answer] += 1;
  }
  const axisSummaries = summarizeAnswersByAxisForInsights(answers);
  const clusters = summarizeAnswerClustersForInsights({ answers });
  const traitSummaries = summarizeAnswersByTraitForInsights(answers, state.traitIndex);
  const traitCoverage = buildTraitCoverage({
    answers,
    traitIndex: state.traitIndex,
    remainingQuestions: state.remainingQuestions,
  });
  const coverage = buildAnswerCoverage({ answers, clusters, remainingQuestions: state.remainingQuestions });
  const summarySignals = buildSummarySignalsForInsights({ clusters, remainingTrunks: coverage.remainingTrunks });
  return {
    totals: {
      answered: answers.length,
      totalQuestions: state.progress.total,
      remaining: state.remaining.total,
      trunkRemaining: state.remaining.trunk,
      branchRemaining: state.remaining.branch,
    },
    distribution,
    axisSummaries,
    clusters,
    traitSummaries,
    traitCoverage,
    coverage,
    summarySignals,
    strongestTendency: summarySignals.primary || "未回答",
    recentAnswers: answers.slice().reverse().slice(0, 20),
    tendencies: renderInsightTendencies({
      answers,
      clusters,
      remainingTrunks: coverage.remainingTrunks,
      summarySignals,
    }),
    updatedAt: formatTokyoDateTime(now),
  };
}

function enrichAnswerInsight(answer, question, analysisIndex, traitIndex, index) {
  if (!SELF_UNDERSTANDING_ANSWER_VALUES.has(answer.answer)) {
    throw new CaptureError(500, "Answer log contains an invalid answer");
  }
  if (!question) {
    throw new CaptureError(500, "Answer references an unknown question");
  }
  const analysisAxis = validateQuestionAnalysisRefs(question, analysisIndex);
  const traitAxis = validateQuestionTraitRefs(question, traitIndex);
  const selectedPoleId = answerSelectedPoleId(answer.answer, question.agreePoleId, question.disagreePoleId);
  const selectedPoleLabel = selectedPoleId ? analysisAxis.polesById.get(selectedPoleId).label : "保留/条件依存";
  const oppositePoleId = answerOppositePoleId(answer.answer, question.agreePoleId, question.disagreePoleId);
  const oppositePoleLabel = oppositePoleId ? analysisAxis.polesById.get(oppositePoleId).label : "";
  const semanticScore = answerSemanticScoreByPole(answer.answer, selectedPoleId, analysisAxis);
  const selectedTraitPoleId = answerSelectedPoleId(answer.answer, question.agreeTraitPoleId, question.disagreeTraitPoleId);
  const selectedTraitPoleLabel = selectedTraitPoleId ? traitAxis.polesById.get(selectedTraitPoleId).label : "保留/条件依存";
  const traitSemanticScore = answerSemanticScoreByPole(answer.answer, selectedTraitPoleId, traitAxis);
  return {
    id: answer.id,
    askedAt: answer.askedAt,
    domain: question.domain,
    theme: question.theme,
    axis: question.axis,
    analysisAxisId: question.analysisAxisId,
    analysisAxisLabel: analysisAxis.label,
    analysisPoleAId: analysisAxis.poleAId,
    analysisPoleALabel: analysisAxis.poleALabel,
    analysisPoleBId: analysisAxis.poleBId,
    analysisPoleBLabel: analysisAxis.poleBLabel,
    categoryId: analysisAxis.categoryId,
    categoryLabel: analysisAxis.categoryLabel,
    traitAxisId: question.traitAxisId,
    traitAxisLabel: traitAxis.label,
    traitPoleAId: traitAxis.poleAId,
    traitPoleALabel: traitAxis.poleALabel,
    traitPoleBId: traitAxis.poleBId,
    traitPoleBLabel: traitAxis.poleBLabel,
    agreeTraitPoleId: question.agreeTraitPoleId,
    disagreeTraitPoleId: question.disagreeTraitPoleId,
    traitSource: question.traitSource,
    agreePoleId: question.agreePoleId,
    disagreePoleId: question.disagreePoleId,
    tags: question.tags,
    coverageRole: question.coverageRole,
    parentId: question.parentId,
    questionText: question.questionText,
    agreeMeaning: question.agreeMeaning,
    disagreeMeaning: question.disagreeMeaning,
    selectedPoleId,
    selectedMeaning: selectedPoleLabel,
    selectedTraitPoleId,
    selectedTraitMeaning: selectedTraitPoleLabel,
    oppositePoleId,
    oppositeMeaning: oppositePoleLabel,
    answer: answer.answer,
    answerLabel: ANSWER_LABELS[answer.answer],
    score: ANSWER_SCORES[answer.answer],
    semanticScore,
    traitSemanticScore,
    order: index,
  };
}

function answerSelectedPoleId(answer, agreePoleId, disagreePoleId) {
  if (answer === "A2" || answer === "A1") {
    return agreePoleId;
  }
  if (answer === "B1" || answer === "B2") {
    return disagreePoleId;
  }
  if (answer === "N0") {
    return "";
  }
  throw new CaptureError(500, "Answer log contains an invalid answer");
}

function answerOppositePoleId(answer, agreePoleId, disagreePoleId) {
  if (answer === "A2" || answer === "A1") {
    return disagreePoleId;
  }
  if (answer === "B1" || answer === "B2") {
    return agreePoleId;
  }
  if (answer === "N0") {
    return "";
  }
  throw new CaptureError(500, "Answer log contains an invalid answer");
}

function answerSemanticScoreByPole(answer, selectedPoleId, analysisAxis) {
  if (answer === "N0") {
    return 0;
  }
  const intensity = Math.abs(ANSWER_SCORES[answer]);
  if (selectedPoleId === analysisAxis.poleAId) {
    return intensity;
  }
  if (selectedPoleId === analysisAxis.poleBId) {
    return -intensity;
  }
  throw new CaptureError(500, "Answer references an unknown analysis pole");
}

function summarizeAnswersByAxisForInsights(answers) {
  const groups = new Map();
  for (const answer of answers) {
    const key = answer.analysisAxisId;
    if (!groups.has(key)) {
      groups.set(key, {
        axis: key,
        analysisAxisId: key,
        label: answer.analysisAxisLabel,
        categoryId: answer.categoryId,
        categoryLabel: answer.categoryLabel,
        poleAId: answer.analysisPoleAId,
        poleALabel: answer.analysisPoleALabel,
        poleBId: answer.analysisPoleBId,
        poleBLabel: answer.analysisPoleBLabel,
        poleCounts: {},
        total: 0,
        score: 0,
        counts: {
          poleA: 0,
          neutral: 0,
          poleB: 0,
        },
        meaningCounts: {},
        evidenceIds: [],
      });
    }
    const group = groups.get(key);
    group.total += 1;
    group.score += answer.semanticScore;
    group.evidenceIds.push(answer.id);
    if (answer.semanticScore > 0) {
      group.counts.poleA += 1;
    } else if (answer.semanticScore < 0) {
      group.counts.poleB += 1;
    } else {
      group.counts.neutral += 1;
    }
    incrementCount(group.meaningCounts, answer.selectedMeaning);
    if (answer.selectedPoleId) {
      incrementCount(group.poleCounts, answer.selectedPoleId);
    }
  }
  return [...groups.values()]
    .map((group) => {
      const averageScore = group.total > 0 ? group.score / group.total : 0;
      const dominantMeaning = dominantMeaningLabel(group);
      return {
        ...group,
        averageScore: Number(averageScore.toFixed(2)),
        scorePercent: scorePercent(averageScore),
        meaningCounts: sortedCountObject(group.meaningCounts),
        poleCounts: sortedCountObject(group.poleCounts),
        dominantMeaning,
        direction: answerClusterDirection(group, dominantMeaning),
      };
    })
    .sort((left, right) => {
      const scoreDiff = Math.abs(right.score) - Math.abs(left.score);
      if (scoreDiff !== 0) {
        return scoreDiff;
      }
      const totalDiff = right.total - left.total;
      return totalDiff !== 0 ? totalDiff : left.label.localeCompare(right.label);
    });
}

function summarizeAnswerClustersForInsights({ answers }) {
  const groups = new Map();
  for (const answer of answers) {
    const key = answer.analysisAxisId;
    if (!groups.has(key)) {
      groups.set(key, {
        id: key,
        label: answer.analysisAxisLabel,
        categoryId: answer.categoryId,
        categoryLabel: answer.categoryLabel,
        agreeMeaningLabel: answer.analysisPoleALabel,
        disagreeMeaningLabel: answer.analysisPoleBLabel,
        total: 0,
        score: 0,
        counts: {
          poleA: 0,
          neutral: 0,
          poleB: 0,
        },
        meaningCounts: {},
        evidenceIds: [],
        items: [],
      });
    }
    const group = groups.get(key);
    group.total += 1;
    group.score += answer.semanticScore;
    group.evidenceIds.push(answer.id);
    if (answer.semanticScore > 0) {
      group.counts.poleA += 1;
    } else if (answer.semanticScore < 0) {
      group.counts.poleB += 1;
    } else {
      group.counts.neutral += 1;
    }
    incrementCount(group.meaningCounts, answer.selectedMeaning);
    group.items.push({
      id: answer.id,
      theme: answer.theme,
      axis: answer.axis,
      analysisAxisId: answer.analysisAxisId,
      analysisAxisLabel: answer.analysisAxisLabel,
      coverageRole: answer.coverageRole,
      questionText: answer.questionText,
      agreeMeaning: answer.agreeMeaning,
      disagreeMeaning: answer.disagreeMeaning,
      agreePoleId: answer.agreePoleId,
      disagreePoleId: answer.disagreePoleId,
      selectedPoleId: answer.selectedPoleId,
      selectedMeaning: answer.selectedMeaning,
      oppositeMeaning: answer.oppositeMeaning,
      answer: answer.answer,
      answerLabel: answer.answerLabel,
      score: answer.score,
      semanticScore: answer.semanticScore,
      askedAt: answer.askedAt,
    });
  }
  return [...groups.values()]
    .map((group) => {
      const averageScore = group.total > 0 ? group.score / group.total : 0;
      const dominantMeaning = dominantMeaningLabel(group);
      return {
        ...group,
        meaningCounts: sortedCountObject(group.meaningCounts),
        agreeMeaningLabel: group.agreeMeaningLabel || "右側",
        disagreeMeaningLabel: group.disagreeMeaningLabel || "左側",
        dominantMeaning,
        averageScore: Number(averageScore.toFixed(2)),
        scorePercent: scorePercent(averageScore),
        direction: answerClusterDirection(group, dominantMeaning),
        confidence: answerClusterConfidence(group),
        reading: answerClusterReading(group, averageScore, dominantMeaning),
        items: group.items.sort((left, right) => left.id.localeCompare(right.id)),
      };
    })
    .sort((left, right) => {
      const confidenceDiff = confidenceRank(right.confidence) - confidenceRank(left.confidence);
      if (confidenceDiff !== 0) {
        return confidenceDiff;
      }
      const totalDiff = right.total - left.total;
      if (totalDiff !== 0) {
        return totalDiff;
      }
      const scoreDiff = Math.abs(right.averageScore) - Math.abs(left.averageScore);
      return scoreDiff !== 0 ? scoreDiff : left.label.localeCompare(right.label);
    });
}

function summarizeAnswersByTraitForInsights(answers, traitIndex) {
  const groups = new Map();
  for (const trait of traitIndex.activeTraitsById.values()) {
    groups.set(trait.traitAxisId, {
      id: trait.traitAxisId,
      traitAxisId: trait.traitAxisId,
      label: trait.label,
      poleAId: trait.poleAId,
      poleALabel: trait.poleALabel,
      poleBId: trait.poleBId,
      poleBLabel: trait.poleBLabel,
      minItems: trait.minItems,
      targetItems: trait.targetItems,
      total: 0,
      score: 0,
      counts: {
        poleA: 0,
        neutral: 0,
        poleB: 0,
      },
      meaningCounts: {},
      poleCounts: {},
      evidenceIds: [],
      items: [],
    });
  }
  for (const answer of answers) {
    const group = groups.get(answer.traitAxisId);
    if (!group) {
      throw new CaptureError(500, "Answer references an unknown trait axis");
    }
    group.total += 1;
    group.score += answer.traitSemanticScore;
    group.evidenceIds.push(answer.id);
    if (answer.traitSemanticScore > 0) {
      group.counts.poleA += 1;
    } else if (answer.traitSemanticScore < 0) {
      group.counts.poleB += 1;
    } else {
      group.counts.neutral += 1;
    }
    incrementCount(group.meaningCounts, answer.selectedTraitMeaning);
    if (answer.selectedTraitPoleId) {
      incrementCount(group.poleCounts, answer.selectedTraitPoleId);
    }
    group.items.push({
      id: answer.id,
      theme: answer.theme,
      questionText: answer.questionText,
      answer: answer.answer,
      answerLabel: answer.answerLabel,
      selectedTraitMeaning: answer.selectedTraitMeaning,
      selectedTraitPoleId: answer.selectedTraitPoleId,
      traitSemanticScore: answer.traitSemanticScore,
      askedAt: answer.askedAt,
    });
  }
  return [...groups.values()]
    .map((group) => {
      const averageScore = group.total > 0 ? group.score / group.total : 0;
      const dominantMeaning = group.total > 0 ? dominantMeaningLabel(group) : "未回答";
      const direction = group.total > 0 ? answerClusterDirection(group, dominantMeaning) : "未回答";
      return {
        ...group,
        meaningCounts: sortedCountObject(group.meaningCounts),
        poleCounts: sortedCountObject(group.poleCounts),
        dominantMeaning,
        averageScore: Number(averageScore.toFixed(2)),
        scorePercent: scorePercent(averageScore),
        direction,
        confidence: traitSummaryConfidence(group),
        reading: traitSummaryReading(group, averageScore, dominantMeaning, direction),
        coveragePercent: Math.round(Math.min(1, group.total / group.targetItems) * 100),
        items: group.items.sort((left, right) => left.id.localeCompare(right.id)),
      };
    })
    .sort((left, right) => {
      const coverageDiff = traitConfidenceRank(right.confidence) - traitConfidenceRank(left.confidence);
      if (coverageDiff !== 0) {
        return coverageDiff;
      }
      const totalDiff = right.total - left.total;
      if (totalDiff !== 0) {
        return totalDiff;
      }
      const scoreDiff = Math.abs(right.averageScore) - Math.abs(left.averageScore);
      return scoreDiff !== 0 ? scoreDiff : left.label.localeCompare(right.label);
    });
}

function incrementCount(counts, key) {
  if (!key) {
    return;
  }
  counts[key] = (counts[key] || 0) + 1;
}

function sortedCountEntries(counts) {
  return Object.entries(counts).sort((left, right) => {
    const countDiff = right[1] - left[1];
    return countDiff !== 0 ? countDiff : left[0].localeCompare(right[0]);
  });
}

function sortedCountObject(counts) {
  return Object.fromEntries(sortedCountEntries(counts));
}

function topCountLabel(counts, fallback) {
  const entries = sortedCountEntries(counts);
  return entries.length ? entries[0][0] : fallback;
}

function nonNeutralMeaningEntries(group) {
  return sortedCountEntries(group.meaningCounts).filter(([label]) => label !== "保留/条件依存");
}

function dominantMeaningLabel(group) {
  const entries = nonNeutralMeaningEntries(group);
  return entries.length ? entries[0][0] : topCountLabel(group.meaningCounts, "保留/条件依存");
}

function topMeaningLabels(group, limit = 2) {
  return nonNeutralMeaningEntries(group).slice(0, limit).map(([label]) => label);
}

function answerClusterDirection(group, dominantMeaning) {
  const nonNeutralEntries = nonNeutralMeaningEntries(group);
  const neutralCount = group.meaningCounts["保留/条件依存"] || 0;
  if (!nonNeutralEntries.length || neutralCount >= nonNeutralEntries[0][1]) {
    return "保留が多い";
  }
  if (nonNeutralEntries.length === 1 || nonNeutralEntries[0][1] > nonNeutralEntries[1][1]) {
    return `${dominantMeaning}寄り`;
  }
  return "条件で変わる";
}

function answerClusterConfidence(group) {
  if (group.total >= 3) {
    return "輪郭あり";
  }
  if (group.total === 2) {
    return "検証中";
  }
  return "仮説";
}

function confidenceRank(value) {
  if (value === "輪郭あり") {
    return 3;
  }
  if (value === "検証中") {
    return 2;
  }
  return 1;
}

function answerClusterReading(group, averageScore, dominantMeaning) {
  const direction = answerClusterDirection(group, dominantMeaning);
  if (direction === "条件で変わる") {
    const labels = topMeaningLabels(group);
    return labels.length >= 2
      ? `「${labels[0]}」と「${labels[1]}」が条件で分かれています。どの制約で反転するかが次の検証点です。`
      : "条件によって判断が割れています。どの制約で反転するかが次の検証点です。";
  }
  if (direction === "保留が多い") {
    return "判断保留が含まれています。場面条件を分けると輪郭が出やすい領域です。";
  }
  if (group.total < 2) {
    return `「${dominantMeaning}」はまだ1問だけの仮説です。関連する枝質問で確かめる必要があります。`;
  }
  if (averageScore >= 1.2) {
    return `この分析軸では「${dominantMeaning}」が強く出ています。`;
  }
  if (averageScore > 0) {
    return `この分析軸ではやや「${dominantMeaning}」に寄っています。`;
  }
  if (averageScore <= -1.2) {
    return `この分析軸では「${dominantMeaning}」が強く出ています。`;
  }
  if (averageScore < 0) {
    return `この分析軸ではやや「${dominantMeaning}」に寄っています。`;
  }
  return "この分析軸では中立に近い判断です。";
}

function traitSummaryConfidence(group) {
  if (group.total >= group.targetItems) {
    return "十分";
  }
  if (group.total >= group.minItems) {
    return "輪郭あり";
  }
  if (group.total > 0) {
    return "仮説";
  }
  return "未検証";
}

function traitConfidenceRank(value) {
  if (value === "十分") {
    return 4;
  }
  if (value === "輪郭あり") {
    return 3;
  }
  if (value === "仮説") {
    return 2;
  }
  return 1;
}

function traitSummaryReading(group, averageScore, dominantMeaning, direction) {
  if (group.total === 0) {
    return "この特性を読む回答がまだありません。次の質問生成で幹として補う対象です。";
  }
  if (direction === "条件で変わる") {
    const labels = topMeaningLabels(group);
    return labels.length >= 2
      ? `「${labels[0]}」と「${labels[1]}」が場面によって分かれています。`
      : "場面によって反応が分かれています。";
  }
  if (direction === "保留が多い") {
    return "保留が多く、場面条件を分ける追加質問が必要です。";
  }
  const coverageNote = group.total < group.minItems ? "まだ仮説です。" : "一定の根拠があります。";
  if (Math.abs(averageScore) >= 1.2) {
    return `「${dominantMeaning}」が強く出ています。${coverageNote}`;
  }
  return `やや「${dominantMeaning}」に寄っています。${coverageNote}`;
}

function scorePercent(score) {
  return Math.round(((Math.max(-2, Math.min(2, score)) + 2) / 4) * 100);
}

function buildAnswerCoverage({ answers, clusters, remainingQuestions }) {
  const answeredAxes = new Set(clusters.map((cluster) => cluster.id));
  const remainingTrunksByAxis = new Map();
  for (const question of remainingQuestions
    .filter((question) => question.coverageRole === "trunk")
    .filter((question) => !answeredAxes.has(question.analysisAxisId))) {
    if (!remainingTrunksByAxis.has(question.analysisAxisId)) {
      remainingTrunksByAxis.set(question.analysisAxisId, question);
    }
  }
  return {
    answered: answers.length,
    clusters: clusters.length,
    multiAnswerClusters: clusters.filter((cluster) => cluster.total >= 2).length,
    conditionalClusters: clusters.filter((cluster) => cluster.direction === "条件で変わる" || cluster.direction === "保留が多い").length,
    singleAnswerClusters: clusters.filter((cluster) => cluster.total < 2).length,
    remainingTrunks: [...remainingTrunksByAxis.values()].map((question) => ({
      id: question.analysisAxisId,
      label: question.analysisAxisLabel || question.theme || question.axis,
      axis: question.analysisAxisId,
    })),
  };
}

function buildTraitCoverage({ answers, traitIndex, remainingQuestions }) {
  const answeredByTrait = new Map();
  for (const answer of answers) {
    answeredByTrait.set(answer.traitAxisId, (answeredByTrait.get(answer.traitAxisId) || 0) + 1);
  }
  const remainingByTrait = new Map();
  for (const question of remainingQuestions) {
    remainingByTrait.set(question.traitAxisId, (remainingByTrait.get(question.traitAxisId) || 0) + 1);
  }
  const traits = [...traitIndex.activeTraitsById.values()].map((trait) => {
    const answered = answeredByTrait.get(trait.traitAxisId) || 0;
    const queued = remainingByTrait.get(trait.traitAxisId) || 0;
    return {
      id: trait.traitAxisId,
      label: trait.label,
      answered,
      queued,
      minItems: trait.minItems,
      targetItems: trait.targetItems,
      totalAvailable: answered + queued,
      needsGeneration: answered + queued < trait.targetItems,
    };
  });
  return {
    totalTraits: traits.length,
    answeredTraits: traits.filter((trait) => trait.answered > 0).length,
    undercoveredTraits: traits.filter((trait) => trait.answered < trait.minItems),
    generationTargets: traits.filter((trait) => trait.needsGeneration),
    traits,
  };
}

function buildSummarySignalsForInsights({ clusters, remainingTrunks }) {
  const stable = clusters
    .filter((cluster) => cluster.total >= 2 && cluster.direction !== "条件で変わる" && cluster.direction !== "保留が多い")
    .sort((left, right) => Math.abs(right.averageScore) - Math.abs(left.averageScore))
    .slice(0, 3);
  const conditional = clusters
    .filter((cluster) => cluster.direction === "条件で変わる" || cluster.direction === "保留が多い")
    .slice(0, 3);
  const thin = clusters
    .filter((cluster) => cluster.total < 2)
    .slice(0, 4);
  const remainingTrunkLabels = remainingTrunks
    .slice(0, 4)
    .map((question) => question.label);
  const primary = stable[0]
    ? `${stable[0].label}: ${stable[0].dominantMeaning || stable[0].direction}`
    : conditional[0]
      ? `${conditional[0].label}: ${conditional[0].direction}`
      : thin[0]
        ? `${thin[0].label}: 仮説段階`
        : "未回答";
  return {
    primary,
    stable,
    conditional,
    thin,
    remainingTrunks: remainingTrunkLabels,
  };
}

function renderInsightTendencies({ answers, clusters, remainingTrunks, summarySignals }) {
  if (!answers.length) {
    return ["まだ回答がないため、傾向は未判定です。"];
  }
  const tendencies = [];
  const strongest = summarySignals.stable[0];
  if (strongest) {
    tendencies.push(`${strongest.label} は複数回答で「${strongest.dominantMeaning || strongest.direction}」が出ています。`);
  }
  const mixed = clusters
    .filter((cluster) => cluster.direction === "条件で変わる")
    .slice(0, 2)
    .map((cluster) => {
      const labels = topMeaningLabels(cluster);
      return labels.length >= 2 ? `${cluster.label}（${labels.slice(0, 2).join(" / ")}）` : cluster.label;
    });
  if (mixed.length) {
    tendencies.push(`${mixed.join("、")} は条件によって判断が変わっています。`);
  }
  const neutral = clusters
    .filter((cluster) => cluster.direction === "保留が多い")
    .slice(0, 2)
    .map((cluster) => cluster.label);
  if (neutral.length) {
    tendencies.push(`${neutral.join("、")} は中立回答が多く、追加質問で輪郭を出します。`);
  }
  const thin = summarySignals.thin.slice(0, 2).map((cluster) => cluster.label);
  if (!tendencies.length && thin.length) {
    tendencies.push(`${thin.join("、")} はまだ1問だけの仮説です。`);
  }
  const remainingTrunkLabels = remainingTrunks
    .slice(0, 3)
    .map((question) => question.label);
  if (remainingTrunkLabels.length) {
    tendencies.push(`未回答の幹は ${remainingTrunkLabels.join("、")} です。`);
  }
  return tendencies;
}

function parseQuestionBank(content) {
  const rows = parseMarkdownRows(content);
  const questions = [];
  for (const columns of rows) {
    if (columns[0] === "id" || columns[0] === "---") {
      continue;
    }
    if (columns.length !== 23) {
      throw new CaptureError(500, "Question bank schema is invalid");
    }
    const status = columns[1];
    const coverageRole = columns[4];
    if (status !== "queued" && status !== "retired") {
      throw new CaptureError(500, "Question bank status is invalid");
    }
    if (coverageRole !== "trunk" && coverageRole !== "branch") {
      throw new CaptureError(500, "Question coverage_role is invalid");
    }
    questions.push({
      id: columns[0],
      status,
      domain: columns[2],
      theme: columns[3],
      coverageRole,
      parentId: columns[5],
      axis: columns[6],
      analysisAxisId: columns[7],
      agreePoleId: columns[8],
      disagreePoleId: columns[9],
      tags: splitCatalogList(columns[10]),
      traitAxisId: columns[11],
      agreeTraitPoleId: columns[12],
      disagreeTraitPoleId: columns[13],
      traitSource: columns[14],
      questionText: columns[15],
      poleA: columns[16],
      poleB: columns[17],
      agreeMeaning: columns[18],
      disagreeMeaning: columns[19],
      questionIntent: columns[20],
      sourceContext: columns[21],
      createdAt: columns[22],
    });
  }
  return questions;
}

function parseAnalysisCatalog(content) {
  if (!content.trim()) {
    throw new CaptureError(500, "Analysis axis catalog is missing");
  }
  const rows = parseMarkdownRows(content);
  const catalog = {
    categories: [],
    axes: [],
    tags: [],
  };
  let header = [];
  for (const columns of rows) {
    if (columns[0] === "category_id" || columns[0] === "analysis_axis_id" || columns[0] === "tag_id") {
      header = columns;
      continue;
    }
    if (!header.length) {
      continue;
    }
    const row = Object.fromEntries(header.map((key, index) => [key, columns[index] || ""]));
    if (header[0] === "category_id") {
      catalog.categories.push({
        categoryId: assertCatalogCell(row.category_id, "category_id"),
        status: assertCatalogStatus(row.status),
        label: assertCatalogCell(row.label, "category label"),
        description: assertCatalogCell(row.description, "category description"),
      });
    } else if (header[0] === "analysis_axis_id") {
      catalog.axes.push({
        analysisAxisId: assertCatalogCell(row.analysis_axis_id, "analysis_axis_id"),
        status: assertCatalogStatus(row.status),
        categoryId: assertCatalogCell(row.category_id, "axis category_id"),
        label: assertCatalogCell(row.label, "axis label"),
        poleAId: assertCatalogCell(row.pole_a_id, "pole_a_id"),
        poleALabel: assertCatalogCell(row.pole_a_label, "pole_a_label"),
        poleBId: assertCatalogCell(row.pole_b_id, "pole_b_id"),
        poleBLabel: assertCatalogCell(row.pole_b_label, "pole_b_label"),
        description: assertCatalogCell(row.description, "axis description"),
      });
    } else if (header[0] === "tag_id") {
      catalog.tags.push({
        tagId: assertCatalogCell(row.tag_id, "tag_id"),
        status: assertCatalogStatus(row.status),
        label: assertCatalogCell(row.label, "tag label"),
        description: assertCatalogCell(row.description, "tag description"),
      });
    }
  }
  if (!catalog.categories.length || !catalog.axes.length || !catalog.tags.length) {
    throw new CaptureError(500, "Analysis axis catalog is incomplete");
  }
  return catalog;
}

function parseTraitCatalog(content) {
  if (!content.trim()) {
    throw new CaptureError(500, "Trait catalog is missing");
  }
  const rows = parseMarkdownRows(content);
  const catalog = {
    traits: [],
    sources: [],
  };
  let header = [];
  for (const columns of rows) {
    if (columns[0] === "trait_axis_id" || columns[0] === "source_id") {
      header = columns;
      continue;
    }
    if (!header.length) {
      continue;
    }
    const row = Object.fromEntries(header.map((key, index) => [key, columns[index] || ""]));
    if (header[0] === "trait_axis_id") {
      catalog.traits.push({
        traitAxisId: assertCatalogCell(row.trait_axis_id, "trait_axis_id"),
        status: assertCatalogStatus(row.status),
        modelSources: assertCatalogCell(row.model_sources, "trait model_sources"),
        label: assertCatalogCell(row.label, "trait label"),
        poleAId: assertCatalogCell(row.pole_a_id, "trait pole_a_id"),
        poleALabel: assertCatalogCell(row.pole_a_label, "trait pole_a_label"),
        poleBId: assertCatalogCell(row.pole_b_id, "trait pole_b_id"),
        poleBLabel: assertCatalogCell(row.pole_b_label, "trait pole_b_label"),
        minItems: assertCatalogInteger(row.min_items, "trait min_items"),
        targetItems: assertCatalogInteger(row.target_items, "trait target_items"),
        description: assertCatalogCell(row.description, "trait description"),
      });
    } else if (header[0] === "source_id") {
      catalog.sources.push({
        sourceId: assertCatalogCell(row.source_id, "source_id"),
        status: assertCatalogStatus(row.status),
        label: assertCatalogCell(row.label, "source label"),
        note: assertCatalogCell(row.note, "source note"),
      });
    }
  }
  if (!catalog.traits.length || !catalog.sources.length) {
    throw new CaptureError(500, "Trait catalog is incomplete");
  }
  return catalog;
}

function buildAnalysisCatalogIndex(catalog) {
  const categoriesById = new Map();
  const activeAxesById = new Map();
  const activeTagsById = new Map();
  const seenAxisIds = new Set();
  const seenTagIds = new Set();
  for (const category of catalog.categories) {
    if (categoriesById.has(category.categoryId)) {
      throw new CaptureError(500, "Analysis category is duplicated");
    }
    categoriesById.set(category.categoryId, category);
  }
  for (const tag of catalog.tags) {
    if (seenTagIds.has(tag.tagId)) {
      throw new CaptureError(500, "Analysis tag is duplicated");
    }
    seenTagIds.add(tag.tagId);
    if (tag.status === "active") {
      activeTagsById.set(tag.tagId, tag);
    }
  }
  for (const axis of catalog.axes) {
    if (seenAxisIds.has(axis.analysisAxisId)) {
      throw new CaptureError(500, "Analysis axis is duplicated");
    }
    seenAxisIds.add(axis.analysisAxisId);
    const category = categoriesById.get(axis.categoryId);
    if (!category) {
      throw new CaptureError(500, "Analysis axis references an unknown category");
    }
    if (axis.poleAId === axis.poleBId) {
      throw new CaptureError(500, "Analysis axis poles must be different");
    }
    if (axis.status === "active") {
      activeAxesById.set(axis.analysisAxisId, {
        ...axis,
        categoryLabel: category.label,
        polesById: new Map([
          [axis.poleAId, { id: axis.poleAId, label: axis.poleALabel }],
          [axis.poleBId, { id: axis.poleBId, label: axis.poleBLabel }],
        ]),
      });
    }
  }
  return { categoriesById, activeAxesById, activeTagsById };
}

function buildTraitCatalogIndex(catalog) {
  const activeTraitsById = new Map();
  const activeSourcesById = new Map();
  const seenTraitIds = new Set();
  const seenSourceIds = new Set();
  for (const source of catalog.sources) {
    if (seenSourceIds.has(source.sourceId)) {
      throw new CaptureError(500, "Trait source is duplicated");
    }
    seenSourceIds.add(source.sourceId);
    if (source.status === "active") {
      activeSourcesById.set(source.sourceId, source);
    }
  }
  for (const trait of catalog.traits) {
    if (seenTraitIds.has(trait.traitAxisId)) {
      throw new CaptureError(500, "Trait axis is duplicated");
    }
    seenTraitIds.add(trait.traitAxisId);
    if (trait.poleAId === trait.poleBId) {
      throw new CaptureError(500, "Trait axis poles must be different");
    }
    if (trait.minItems > trait.targetItems) {
      throw new CaptureError(500, "Trait axis min_items must not exceed target_items");
    }
    if (trait.status === "active") {
      activeTraitsById.set(trait.traitAxisId, {
        ...trait,
        polesById: new Map([
          [trait.poleAId, { id: trait.poleAId, label: trait.poleALabel }],
          [trait.poleBId, { id: trait.poleBId, label: trait.poleBLabel }],
        ]),
      });
    }
  }
  return { activeTraitsById, activeSourcesById };
}

function validateQuestionAnalysisRefs(question, analysisIndex) {
  const axis = analysisIndex.activeAxesById.get(question.analysisAxisId);
  if (!axis) {
    throw new CaptureError(500, "Question references an unknown analysis axis");
  }
  if (!axis.polesById.has(question.agreePoleId)) {
    throw new CaptureError(500, "Question agree_pole_id is invalid");
  }
  if (!axis.polesById.has(question.disagreePoleId)) {
    throw new CaptureError(500, "Question disagree_pole_id is invalid");
  }
  if (question.agreePoleId === question.disagreePoleId) {
    throw new CaptureError(500, "Question pole mapping must use two different poles");
  }
  if (!question.tags.length) {
    throw new CaptureError(500, "Question tags are required");
  }
  for (const tag of question.tags) {
    if (!analysisIndex.activeTagsById.has(tag)) {
      throw new CaptureError(500, "Question references an unknown tag");
    }
  }
  return axis;
}

function validateQuestionTraitRefs(question, traitIndex) {
  const axis = traitIndex.activeTraitsById.get(question.traitAxisId);
  if (!axis) {
    throw new CaptureError(500, "Question references an unknown trait axis");
  }
  if (!axis.polesById.has(question.agreeTraitPoleId)) {
    throw new CaptureError(500, "Question agree_trait_pole_id is invalid");
  }
  if (!axis.polesById.has(question.disagreeTraitPoleId)) {
    throw new CaptureError(500, "Question disagree_trait_pole_id is invalid");
  }
  if (question.agreeTraitPoleId === question.disagreeTraitPoleId) {
    throw new CaptureError(500, "Question trait pole mapping must use two different poles");
  }
  const sources = splitCatalogList(question.traitSource);
  if (!sources.length) {
    throw new CaptureError(500, "Question trait_source is invalid");
  }
  for (const source of sources) {
    if (!traitIndex.activeSourcesById.has(source)) {
      throw new CaptureError(500, "Question trait_source is invalid");
    }
  }
  return axis;
}

function splitCatalogList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function assertCatalogCell(value, field) {
  const text = String(value || "").trim();
  if (!text || text.includes("|") || text.includes("\n") || text.includes("\r")) {
    throw new CaptureError(500, `${field} is invalid`);
  }
  return text;
}

function assertCatalogInteger(value, field) {
  const text = assertCatalogCell(value, field);
  if (!/^[1-9]\d*$/.test(text)) {
    throw new CaptureError(500, `${field} is invalid`);
  }
  return Number(text);
}

function assertCatalogStatus(value) {
  const status = assertCatalogCell(value, "catalog status");
  if (status !== "active" && status !== "proposed" && status !== "retired") {
    throw new CaptureError(500, "Catalog status is invalid");
  }
  return status;
}

function parseAnswerLog(content) {
  const rows = parseMarkdownRows(content);
  const answers = [];
  for (const columns of rows) {
    if (columns.length !== 9) {
      continue;
    }
    if (columns[0] === "id" || columns[0] === "---") {
      continue;
    }
    answers.push({
      id: columns[0],
      askedAt: columns[1],
      domain: columns[2],
      axis: columns[3],
      poleA: columns[4],
      poleB: columns[5],
      answer: columns[6],
      questionIntent: columns[7],
      sourceContext: columns[8],
    });
  }
  return answers;
}

function isAgreeDisagreeAnswer(answer) {
  return answer.poleA === "賛成" && answer.poleB === "反対";
}

function parseGenerationJobs(content) {
  const rows = parseMarkdownRows(content);
  const jobs = [];
  for (const columns of rows) {
    if (columns.length !== 6) {
      continue;
    }
    if (columns[0] === "id" || columns[0] === "---") {
      continue;
    }
    jobs.push({
      id: columns[0],
      status: columns[1],
      requestedAt: columns[2],
      completedAt: columns[3],
      result: columns[4],
      message: columns[5],
    });
  }
  return jobs;
}

function newestActiveJob(jobs) {
  for (let index = jobs.length - 1; index >= 0; index -= 1) {
    if (GENERATION_ACTIVE_STATUSES.has(jobs[index].status)) {
      return jobs[index];
    }
  }
  return null;
}

function parseMarkdownRows(content) {
  if (!content) {
    return [];
  }
  const rows = [];
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) {
      continue;
    }
    const columns = trimmed.slice(1, -1).split("|").map((column) => column.trim().replace(/\\\|/g, "|"));
    if (columns.every((column) => /^:?-{3,}:?$/.test(column))) {
      continue;
    }
    rows.push(columns);
  }
  return rows;
}

function appendMarkdownTableRow(content, row, fallbackHeader) {
  const baseContent = content && content.trim() ? content : fallbackHeader;
  const line = `| ${row.map(markdownTableCell).join(" | ")} |`;
  return `${baseContent.replace(/\s*$/, "\n")}${line}\n`;
}

function markdownTableCell(value) {
  const text = String(value ?? "").trim();
  if (text.includes("|") || text.includes("\n") || text.includes("\r")) {
    throw new CaptureError(400, "Markdown table value is invalid");
  }
  return text;
}

function upsertNotificationSubscription(content, row) {
  const rows = parseMarkdownRows(content)
    .filter((columns) => columns.length === 7)
    .filter((columns) => columns[0] !== "id")
    .filter((columns) => columns[0] !== row[0]);
  const normalizedRows = rows.map((columns) => `| ${columns.map(markdownTableCell).join(" | ")} |`);
  normalizedRows.push(`| ${row.map(markdownTableCell).join(" | ")} |`);
  return `${NOTIFICATION_SUBSCRIPTIONS_HEADER}${normalizedRows.join("\n")}\n`;
}

async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function prepareCaptureFile({ capture, createdAt, id, fetchUrlTitle }) {
  const enrichedCapture = await enrichCaptureMetadata(capture, fetchUrlTitle);
  return {
    capture: enrichedCapture,
    path: buildCapturePath(enrichedCapture, createdAt, id),
    content: renderMarkdown(enrichedCapture, createdAt),
  };
}

async function enrichCaptureMetadata(capture, fetchUrlTitle) {
  const sourceHost = capture.url ? new URL(capture.url).hostname : "";
  let fetchedTitle = "";
  if (capture.url) {
    try {
      fetchedTitle = await fetchUrlTitle(capture.url);
    } catch (error) {
      console.warn("capture title fetch failed", {
        url: capture.url,
        error: publicError(error),
      });
    }
  }
  const title = chooseTitle({
    fetchedTitle,
    sharedTitle: capture.title,
    text: capture.text,
    url: capture.url,
    sourceHost,
  });
  const titleShort = normalizeShortDescription(title);
  return {
    ...capture,
    sourceHost,
    title,
    titleShort,
  };
}

function chooseTitle({ fetchedTitle, sharedTitle, text, url, sourceHost }) {
  const candidates = [
    fetchedTitle,
    sharedTitle,
    firstTextTitle(text),
    url ? sourceHost : "",
    "無題",
  ];
  return candidates.find((candidate) => candidate.trim()) || "無題";
}

function firstTextTitle(text) {
  for (const line of text.split(/\r?\n/)) {
    const cleaned = line.replace(URL_RE, "").trim();
    if (cleaned) {
      return cleaned;
    }
  }
  return "";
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

function validateOriginIfPresent(request, env) {
  requireEnv(env, ["ALLOWED_ORIGIN"]);
  const origin = request.headers.get("origin");
  if (origin && origin !== env.ALLOWED_ORIGIN) {
    throw new CaptureError(403, "Invalid origin");
  }
}

async function readJsonPayload(request) {
  const bodyText = await readLimitedRequestText(request, MAX_BODY_BYTES);
  try {
    return JSON.parse(bodyText);
  } catch (_error) {
    throw new CaptureError(400, "Request body must be valid JSON");
  }
}

async function readLimitedRequestText(request, maxBytes) {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new CaptureError(413, "Request body is too large");
  }
  const bodyText = await request.text();
  if (new TextEncoder().encode(bodyText).length > maxBytes) {
    throw new CaptureError(413, "Request body is too large");
  }
  return bodyText;
}

export function normalizeCapturePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new CaptureError(400, "Request body must be an object");
  }

  const text = optionalString(payload.text, "text");
  const suppliedUrl = optionalString(payload.url, "url").trim();
  const title = optionalString(payload.title, "title").trim();
  const target = optionalString(payload.target, "target").trim();
  const routeNonce = optionalString(payload.routeNonce, "routeNonce").trim();

  if (!target) {
    throw new CaptureError(400, "target is required");
  }
  if (target !== "journal" && target !== "knowledge") {
    throw new CaptureError(400, "target is invalid");
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw new CaptureError(400, "Text is too long");
  }
  if (suppliedUrl.length > MAX_URL_LENGTH) {
    throw new CaptureError(400, "URL is too long");
  }
  if (title.length > MAX_TITLE_LENGTH) {
    throw new CaptureError(400, "Title is too long");
  }

  const detectedUrl = suppliedUrl || detectFirstUrl(text);
  const normalizedUrl = detectedUrl ? normalizeHttpUrl(detectedUrl, "url") : "";
  if (!text.trim() && !normalizedUrl) {
    throw new CaptureError(400, "Text or URL is required");
  }

  return {
    text,
    url: normalizedUrl,
    title,
    target,
    routeNonce,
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
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const kind = captureKind(capture);
  const shortId = id.slice(0, 6);
  const titleShort = fitFilenameShortSegment(normalizeShortDescription(capture.titleShort || capture.title), date, kind, shortId);
  return `${root}/${parts.year}/${parts.month}/${date}_${kind}_${titleShort}_${shortId}.md`;
}

function captureKind(capture) {
  if (!capture.url) {
    return "メモ";
  }
  const host = (capture.sourceHost || new URL(capture.url).hostname).toLowerCase();
  return host === "x.com" || host === "twitter.com" ? "投稿" : "記事";
}

function fitFilenameShortSegment(shortSegment, date, kind, shortId) {
  const filenameWithoutShort = `${date}_${kind}__${shortId}.md`;
  const maxShortLength = Math.max(1, 64 - filenameWithoutShort.length);
  return trimFilenameEdges(Array.from(shortSegment).slice(0, maxShortLength).join("")) || "無題";
}

function renderMarkdown(capture, createdAt) {
  const tags = capture.url ? ["capture", "url"] : ["capture", "memo"];
  const body = capture.text || capture.url || "";
  const lines = [
    "---",
    "type: capture",
    `target: ${capture.target}`,
    "status: inbox",
    `captured_at: ${yamlString(createdAt.toISOString())}`,
    `source: ${yamlString(capture.source)}`,
  ];
  if (capture.url) {
    lines.push(`source_url: ${yamlString(capture.url)}`);
    lines.push(`source_host: ${yamlString(capture.sourceHost)}`);
  }
  lines.push(`title: ${yamlString(capture.title)}`);
  lines.push(`title_short: ${yamlString(capture.titleShort)}`);
  lines.push("tags:");
  for (const tag of tags) {
    lines.push(`  - ${tag}`);
  }
  lines.push("---", "", `# ${capture.title}`, "", body);
  if (capture.url) {
    lines.push("", `Source: <${capture.url}>`);
  }
  return `${lines.join("\n")}\n`;
}

function parseCaptureFile({ path, sha, content, includeBody }) {
  const parsed = parseCaptureFrontmatter(content);
  const frontmatter = parsed.frontmatter;
  const tags = Array.isArray(frontmatter.tags) ? frontmatter.tags : [];
  if (frontmatter.type && frontmatter.type !== "capture") {
    throw new CaptureError(500, "Capture file type is invalid");
  }
  if (!frontmatter.type && !tags.includes("capture")) {
    throw new CaptureError(500, "Capture file type is invalid");
  }
  const target = frontmatter.target || captureTargetFromPath(path);
  if (target !== "journal" && target !== "knowledge") {
    throw new CaptureError(500, "Capture target is invalid");
  }
  if (frontmatter.status !== "inbox" && frontmatter.status !== "done") {
    throw new CaptureError(500, "Capture status is invalid");
  }
  const title = requiredFrontmatterString(frontmatter, "title");
  const capturedAt = captureCapturedAt(frontmatter, path);
  const sourceUrl = String(frontmatter.source_url || frontmatter.url || "");
  const sourceHost = String(frontmatter.source_host || captureSourceHost(sourceUrl));
  const item = {
    path,
    sha,
    target,
    status: frontmatter.status,
    completed: frontmatter.status === "done",
    capturedAt,
    date: capturedAt.slice(0, 10),
    source: String(frontmatter.source || ""),
    sourceUrl,
    sourceHost,
    title,
    titleShort: String(frontmatter.title_short || title),
    kind: tags.includes("url") ? "URL" : "メモ",
    excerpt: captureExcerpt(parsed.body),
  };
  if (includeBody) {
    item.body = captureBody(parsed.body);
  }
  return item;
}

function parseCaptureFrontmatter(content) {
  const match = String(content).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) {
    throw new CaptureError(500, "Capture frontmatter is missing");
  }
  return {
    frontmatter: parseSimpleYamlFrontmatter(match[1]),
    body: String(content).slice(match[0].length),
  };
}

function parseSimpleYamlFrontmatter(source) {
  const result = {};
  let currentArrayKey = "";
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }
    const arrayItem = line.match(/^\s+-\s*(.*)$/);
    if (arrayItem) {
      if (!currentArrayKey) {
        throw new CaptureError(500, "Capture frontmatter array is invalid");
      }
      result[currentArrayKey].push(parseYamlScalar(arrayItem[1]));
      continue;
    }
    const pair = line.match(/^([A-Za-z0-9_]+):(?:\s*(.*))?$/);
    if (!pair) {
      throw new CaptureError(500, "Capture frontmatter is invalid");
    }
    currentArrayKey = "";
    const key = pair[1];
    const value = pair[2] || "";
    if (value === "") {
      result[key] = [];
      currentArrayKey = key;
    } else {
      result[key] = parseYamlScalar(value);
    }
  }
  return result;
}

function parseYamlScalar(value) {
  const text = String(value || "").trim();
  if (text.startsWith('"') && text.endsWith('"')) {
    try {
      return JSON.parse(text);
    } catch (_error) {
      throw new CaptureError(500, "Capture frontmatter string is invalid");
    }
  }
  return text;
}

function requiredFrontmatterString(frontmatter, key) {
  const value = frontmatter[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new CaptureError(500, `Capture ${key} is missing`);
  }
  return value;
}

function captureCapturedAt(frontmatter, path) {
  const value = String(frontmatter.captured_at || frontmatter.created || "").trim();
  if (value) {
    return value;
  }
  const isoDate = captureDateFromPath(path);
  if (isoDate) {
    return `${isoDate}T00:00:00.000Z`;
  }
  const legacyDate = path.match(/(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/);
  if (legacyDate) {
    return `${legacyDate[1]}-${legacyDate[2]}-${legacyDate[3]}T${legacyDate[4]}:${legacyDate[5]}:${legacyDate[6]}.000Z`;
  }
  throw new CaptureError(500, "Capture captured_at is missing");
}

function captureSourceHost(sourceUrl) {
  if (!sourceUrl) {
    return "";
  }
  try {
    return new URL(sourceUrl).hostname;
  } catch (_error) {
    return "";
  }
}

function captureBody(body) {
  const lines = String(body || "").split(/\r?\n/);
  while (lines.length && !lines[0].trim()) {
    lines.shift();
  }
  if (lines[0] && lines[0].startsWith("# ")) {
    lines.shift();
  }
  while (lines.length && !lines[0].trim()) {
    lines.shift();
  }
  return lines
    .filter((line) => !/^Source: <https?:\/\/[^>]+>$/.test(line.trim()))
    .join("\n")
    .trim();
}

function captureExcerpt(body) {
  const text = captureBody(body).replace(/\s+/g, " ").trim();
  return Array.from(text).slice(0, 92).join("") + (Array.from(text).length > 92 ? "..." : "");
}

function replaceCaptureFrontmatterStatus(content, nextStatus) {
  const source = String(content);
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) {
    throw new CaptureError(500, "Capture frontmatter is missing");
  }
  if (!/^status:\s*(inbox|done)\s*$/m.test(match[1])) {
    throw new CaptureError(500, "Capture status is missing");
  }
  const updatedFrontmatter = match[1].replace(/^status:\s*(inbox|done)\s*$/m, `status: ${nextStatus}`);
  return source.slice(0, match.index) + "---\n" + updatedFrontmatter + "\n---\n" + source.slice(match[0].length);
}

export async function fetchUrlTitleFromUrl(url) {
  let currentUrl;
  try {
    currentUrl = new URL(url);
  } catch (_error) {
    return "";
  }
  if (!isTitleFetchAllowed(currentUrl)) {
    return "";
  }

  for (let redirects = 0; redirects <= MAX_TITLE_REDIRECTS; redirects += 1) {
    const response = await fetch(currentUrl.toString(), {
      redirect: "manual",
      headers: {
        "Accept": "text/html,application/xhtml+xml",
        "User-Agent": "sota411-capture-worker",
      },
      signal: AbortSignal.timeout(TITLE_FETCH_TIMEOUT_MS),
    });
    if (isRedirectStatus(response.status)) {
      if (redirects >= MAX_TITLE_REDIRECTS) {
        return "";
      }
      const location = response.headers.get("location");
      if (!location) {
        return "";
      }
      const nextUrl = new URL(location, currentUrl);
      if (!isTitleFetchAllowed(nextUrl)) {
        return "";
      }
      currentUrl = nextUrl;
      continue;
    }
    if (!response.ok) {
      return "";
    }
    const html = await readLimitedText(response, MAX_TITLE_HTML_BYTES);
    return extractHtmlTitle(html);
  }
  return "";
}

function isRedirectStatus(status) {
  return status >= 300 && status < 400;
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

function isTitleFetchAllowed(url) {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return false;
  }
  const hostname = normalizeHostname(url.hostname);
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    return false;
  }
  if (isForbiddenIpv4(hostname) || isForbiddenIpv6(hostname)) {
    return false;
  }
  return true;
}

function normalizeHostname(hostname) {
  return hostname.toLowerCase().replace(/^\[|\]$/g, "");
}

function isForbiddenIpv4(hostname) {
  const parts = hostname.split(".");
  if (parts.length !== 4) {
    return false;
  }
  const numbers = parts.map((part) => Number(part));
  if (numbers.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [a, b] = numbers;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

function isForbiddenIpv6(hostname) {
  if (!hostname.includes(":")) {
    return false;
  }
  const bytes = parseIpv6Bytes(hostname);
  if (!bytes) {
    return true;
  }
  const allZero = bytes.every((byte) => byte === 0);
  const loopback = bytes.slice(0, 15).every((byte) => byte === 0) && bytes[15] === 1;
  const linkLocal = bytes[0] === 0xfe && (bytes[1] & 0xc0) === 0x80;
  const uniqueLocal = (bytes[0] & 0xfe) === 0xfc;
  const ipv4Mapped = bytes.slice(0, 10).every((byte) => byte === 0) && bytes[10] === 0xff && bytes[11] === 0xff;
  return allZero || loopback || linkLocal || uniqueLocal || ipv4Mapped;
}

function parseIpv6Bytes(hostname) {
  let value = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const zoneIndex = value.indexOf("%");
  if (zoneIndex !== -1) {
    value = value.slice(0, zoneIndex);
  }

  const ipv4Match = value.match(/(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (ipv4Match) {
    const ipv4Parts = parseIpv4Parts(ipv4Match[1]);
    if (!ipv4Parts) {
      return null;
    }
    const high = ((ipv4Parts[0] << 8) | ipv4Parts[1]).toString(16);
    const low = ((ipv4Parts[2] << 8) | ipv4Parts[3]).toString(16);
    value = value.slice(0, ipv4Match.index + 1) + high + ":" + low;
  }

  if ((value.match(/::/g) || []).length > 1) {
    return null;
  }

  const [headText, tailText = ""] = value.split("::");
  const head = splitIpv6Groups(headText);
  const tail = splitIpv6Groups(tailText);
  if (!head || !tail) {
    return null;
  }

  let groups;
  if (value.includes("::")) {
    const zeroCount = 8 - head.length - tail.length;
    if (zeroCount < 1) {
      return null;
    }
    groups = [...head, ...Array(zeroCount).fill(0), ...tail];
  } else {
    groups = head;
  }

  if (groups.length !== 8) {
    return null;
  }

  const bytes = new Uint8Array(16);
  for (let index = 0; index < groups.length; index += 1) {
    bytes[index * 2] = groups[index] >> 8;
    bytes[index * 2 + 1] = groups[index] & 0xff;
  }
  return bytes;
}

function splitIpv6Groups(value) {
  if (!value) {
    return [];
  }
  const rawGroups = value.split(":");
  const groups = [];
  for (const group of rawGroups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) {
      return null;
    }
    groups.push(Number.parseInt(group, 16));
  }
  return groups;
}

function parseIpv4Parts(hostname) {
  const parts = hostname.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const numbers = parts.map((part) => Number(part));
  if (numbers.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null;
  }
  return numbers;
}

function shareErrorMessage(code) {
  if (!code) {
    return "";
  }
  if (code === "too_large") {
    return "共有内容が長すぎます";
  }
  return "共有内容を復元できませんでした";
}

function isGitHubCreateConflict(status, result) {
  if (status === 409) {
    return true;
  }
  const message = typeof result.message === "string" ? result.message.toLowerCase() : "";
  if (status === 422 && (message.includes("sha") || message.includes("already exists") || message.includes("exists"))) {
    return true;
  }
  return false;
}

function normalizeShortDescription(value) {
  const normalized = trimFilenameEdges(
    value
      .normalize("NFKC")
      .toLowerCase()
      .replace(BAD_FILENAME_CHARS_RE, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-"),
  );
  const truncated = trimFilenameEdges(Array.from(normalized || "無題").slice(0, 32).join(""));
  return truncated || "無題";
}

function trimFilenameEdges(value) {
  return value.replace(/^[-_.]+|[-_.]+$/g, "");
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

function formatTokyoDateTime(date) {
  const parts = formatTokyoParts(date);
  return `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`;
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

  const apiPath = path.split("/").map((segment) => encodeURIComponent(segment)).join("/");
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${apiPath}`;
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
  if (isGitHubCreateConflict(response.status, result)) {
    throw new CaptureError(409, "Capture path already exists");
  }
  if (response.status !== 201) {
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

export async function readVaultFileFromGitHub({ env, path }) {
  requireEnv(env, [
    "GITHUB_TOKEN",
    "GITHUB_OWNER",
    "GITHUB_REPO",
    "GITHUB_BRANCH",
  ]);

  const apiUrl = githubContentsApiUrl(env, path);
  const response = await fetch(`${apiUrl}?ref=${encodeURIComponent(env.GITHUB_BRANCH)}`, {
    method: "GET",
    headers: githubHeaders(env),
  });
  const result = await response.json().catch(() => ({}));
  if (response.status === 404) {
    return { exists: false, sha: "", content: "" };
  }
  if (!response.ok) {
    console.error("github content read failed", {
      path,
      status: response.status,
      message: typeof result.message === "string" ? result.message : "unknown",
    });
    throw new CaptureError(502, "GitHub read failed");
  }
  if (typeof result.sha !== "string" || typeof result.content !== "string") {
    throw new CaptureError(502, "GitHub response is missing content");
  }
  return {
    exists: true,
    sha: result.sha,
    content: base64DecodeUtf8(result.content.replace(/\s+/g, "")),
  };
}

export async function updateVaultFileOnGitHub({ env, path, content, sha, message }) {
  requireEnv(env, [
    "GITHUB_TOKEN",
    "GITHUB_OWNER",
    "GITHUB_REPO",
    "GITHUB_BRANCH",
    "GITHUB_AUTHOR_NAME",
    "GITHUB_AUTHOR_EMAIL",
  ]);

  const body = {
    message,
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
  };
  if (sha) {
    body.sha = sha;
  }

  const response = await fetch(githubContentsApiUrl(env, path), {
    method: "PUT",
    headers: githubHeaders(env),
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (response.status === 409 || response.status === 422) {
    throw new CaptureError(409, "Vault file update conflict");
  }
  if (response.status !== 200 && response.status !== 201) {
    console.error("github content update failed", {
      path,
      status: response.status,
      message: typeof result.message === "string" ? result.message : "unknown",
    });
    throw new CaptureError(502, "GitHub update failed");
  }
  if (!result.commit || typeof result.commit.sha !== "string") {
    throw new CaptureError(502, "GitHub response is missing commit SHA");
  }
  return result.commit.sha;
}

export async function listVaultFilesFromGitHub({ env, roots }) {
  requireEnv(env, [
    "GITHUB_TOKEN",
    "GITHUB_OWNER",
    "GITHUB_REPO",
    "GITHUB_BRANCH",
  ]);
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/git/trees/${encodeURIComponent(env.GITHUB_BRANCH)}?recursive=1`;
  const response = await fetch(apiUrl, {
    method: "GET",
    headers: githubHeaders(env),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("github tree read failed", {
      status: response.status,
      message: typeof result.message === "string" ? result.message : "unknown",
    });
    throw new CaptureError(502, "GitHub tree read failed");
  }
  if (result.truncated === true) {
    throw new CaptureError(502, "GitHub tree response is truncated");
  }
  if (!Array.isArray(result.tree)) {
    throw new CaptureError(502, "GitHub tree response is invalid");
  }
  return result.tree
    .filter((item) => item && item.type === "blob" && typeof item.path === "string")
    .map((item) => item.path)
    .filter((path) => roots.some((root) => path.startsWith(root)));
}

function githubContentsApiUrl(env, path) {
  const apiPath = path.split("/").map((segment) => encodeURIComponent(segment)).join("/");
  return `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/contents/${apiPath}`;
}

function githubHeaders(env) {
  return {
    "Accept": "application/vnd.github+json",
    "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
    "Content-Type": "application/json",
    "User-Agent": "sota411-capture-worker",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function base64EncodeUtf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function base64DecodeUtf8(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export async function resolveCaptureSource(request, env, routeNonce, now) {
  const nowFn = typeof now === "function" ? now : () => now;
  const cookie = parseCookies(request.headers.get("cookie") || "")[ROUTE_CONTEXT_COOKIE];
  if (!cookie) {
    return { source: "web", clearCookie: false };
  }
  const context = await verifyRouteContextCookie(env, cookie, nowFn);
  if (!routeNonce || routeNonce !== context.nonce) {
    return { source: "web", clearCookie: true };
  }
  return { source: context.source, clearCookie: true };
}

async function createRouteContextCookie(env, issuedAt, nonce) {
  const context = {
    source: "android",
    issued_at: issuedAt.toISOString(),
    expires_at: new Date(issuedAt.getTime() + ROUTE_CONTEXT_TTL_MS).toISOString(),
    nonce,
  };
  const signature = await signRouteContext(env, context);
  const value = base64UrlEncode(JSON.stringify({ ...context, signature }));
  return `${ROUTE_CONTEXT_COOKIE}=${value}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`;
}

async function verifyRouteContextCookie(env, value, now) {
  let context;
  try {
    context = JSON.parse(base64UrlDecode(value));
  } catch (_error) {
    throw new CaptureError(400, "Invalid route context");
  }
  const unsigned = {
    source: context.source,
    issued_at: context.issued_at,
    expires_at: context.expires_at,
    nonce: context.nonce,
  };
  if (
    context.source !== "android" ||
    typeof context.nonce !== "string" ||
    typeof context.signature !== "string" ||
    Number.isNaN(new Date(context.expires_at).getTime())
  ) {
    throw new CaptureError(400, "Invalid route context");
  }
  if (new Date(context.expires_at).getTime() <= now().getTime()) {
    throw new CaptureError(400, "Invalid route context");
  }
  const expected = await signRouteContext(env, unsigned);
  if (!constantTimeEqual(context.signature, expected)) {
    throw new CaptureError(400, "Invalid route context");
  }
  return context;
}

async function signRouteContext(env, context) {
  requireEnv(env, ["ROUTE_CONTEXT_SECRET"]);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.ROUTE_CONTEXT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const payload = `${context.source}\n${context.issued_at}\n${context.expires_at}\n${context.nonce}`;
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return base64UrlEncodeBytes(new Uint8Array(signature));
}

function constantTimeEqual(left, right) {
  const leftBytes = new TextEncoder().encode(left);
  const rightBytes = new TextEncoder().encode(right);
  if (leftBytes.length !== rightBytes.length) {
    return false;
  }
  let diff = 0;
  for (let index = 0; index < leftBytes.length; index += 1) {
    diff |= leftBytes[index] ^ rightBytes[index];
  }
  return diff === 0;
}

function clearRouteContextCookie() {
  return `${ROUTE_CONTEXT_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

function parseCookies(header) {
  const result = {};
  for (const part of header.split(";")) {
    const [name, ...valueParts] = part.trim().split("=");
    if (!name) {
      continue;
    }
    result[name] = valueParts.join("=");
  }
  return result;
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

function createNonceValue() {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return createRandomId();
}

function renderPage({ title = "", text = "", url = "", routeNonce = "", error = "", embedded = false } = {}) {
  const metadataOpen = title || url ? " open" : "";
  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Capture</title>
    <link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icons/icon-192.png">
    <meta name="theme-color" content="#111111">
    <link rel="stylesheet" href="/assets/capture.css">
    <script type="module" src="/assets/capture.js"></script>
  </head>
  <body>
    <main class="workspace" data-target="journal">
      <section class="composer" aria-labelledby="capture-title">
        <form id="capture-form" class="capture-form" method="post" action="/api/capture" data-service-worker-call="navigator.serviceWorker.register"${embedded ? ' data-android-embed="true"' : ""}>
          <header class="composer-topbar">
            <h1 id="capture-title">Capture</h1>
            ${embedded ? "" : `<div class="topbar-actions">
              <button id="install-diagnostics" class="diagnostics-button" type="button" aria-label="PWA状態を確認">状態</button>
              <button id="install-app" class="install-button" type="button" aria-label="PWAとしてインストール" hidden>インストール</button>
              ${renderModeSwitch("capture")}
            </div>`}
          </header>

          <input id="route-nonce" type="hidden" name="route_nonce" value="${escapeHtml(routeNonce)}">

          <label class="field-row memo-field">
            <span class="visually-hidden">Memo</span>
            <textarea id="text" name="text" rows="10" maxlength="${MAX_TEXT_LENGTH}" placeholder="メモやURLをここに入力...">${escapeHtml(text)}</textarea>
          </label>

          <details id="metadata-panel" class="metadata-panel"${metadataOpen}>
            <summary>詳細（任意）</summary>
            <div class="metadata-fields">
              <label class="field-row">
                <span>Title</span>
                <input id="title" name="title" maxlength="${MAX_TITLE_LENGTH}" value="${escapeHtml(title)}" placeholder="共有元タイトル">
              </label>

              <label class="field-row">
                <span>URL</span>
                <input id="url" name="url" maxlength="${MAX_URL_LENGTH}" value="${escapeHtml(url)}" placeholder="https://example.com/article">
              </label>
            </div>
          </details>

          <fieldset class="target-control">
            <legend class="target-label">保存先</legend>
            <div class="segments">
              <label><input type="radio" name="target_mode" value="auto" checked><span>自動</span></label>
              <label><input type="radio" name="target_mode" value="journal"><span>journal</span></label>
              <label><input type="radio" name="target_mode" value="knowledge"><span>knowledge</span></label>
            </div>
          </fieldset>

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

          <p id="status" class="status" role="status" aria-live="polite"${error ? ' data-state="error"' : ""}>${escapeHtml(error)}</p>

          <div class="action-bar" aria-label="入力操作">
            <button id="clear-text" class="action-button clear-text-button" type="button" aria-label="入力を消去">×</button>
            <button id="submit" class="action-button send-button" type="submit" aria-label="保存">↑</button>
          </div>
        </form>
      </section>
    </main>
  </body>
</html>`;
}

function renderModeSwitch(active, extraClass = "", embedded = false) {
  if (embedded) {
    return "";
  }
  const classes = extraClass ? `mode-switch ${extraClass}` : "mode-switch";
  return `<nav class="${classes}" aria-label="画面切替">
                <a class="mode-switch-link" href="/"${active === "capture" ? ' aria-current="page"' : ""}>Capture</a>
                <a class="mode-switch-link" href="/self-understanding"${active === "self" ? ' aria-current="page"' : ""}>質問</a>
                <a class="mode-switch-link" href="/memos"${active === "memos" ? ' aria-current="page"' : ""}>Memo</a>
                <a class="mode-switch-link" href="/answers"${active === "answers" ? ' aria-current="page"' : ""}>回答</a>
                <a class="mode-switch-link" href="/study"${active === "study" ? ' aria-current="page"' : ""}>学習</a>
              </nav>`;
}

function renderSelfUnderstandingPage({ embedded = false } = {}) {
  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>自己理解</title>
    <link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icons/icon-192.png">
    <meta name="theme-color" content="#111111">
    <link rel="stylesheet" href="/assets/capture.css">
    <script type="module" src="/assets/self-understanding.js"></script>
  </head>
  <body class="self-body">
    <main id="self-understanding-app" class="self-screen">
      <section class="self-stage" aria-labelledby="question-text">
        <header class="self-topbar">
          <h1>質問</h1>
          ${renderModeSwitch("self", "", embedded)}
        </header>

        <header class="self-progress" aria-label="回答進捗">
          <span id="progress-label" class="self-progress-label">設問 -/-</span>
          <div class="self-progress-track" aria-hidden="true">
            <span id="progress-fill" class="self-progress-fill"></span>
          </div>
        </header>

        <section class="self-question-panel">
          <p id="question-meta" class="self-question-meta">読み込み中</p>
          <h1 id="question-text" class="self-question-text">質問を読み込んでいます...</h1>

          <form id="answer-form" class="self-answer-form">
            <fieldset class="self-scale-field">
              <legend class="visually-hidden">回答</legend>
              <div class="self-scale" aria-label="回答を選択">
                <label class="self-scale-option" aria-label="強く賛成">
                  <input type="radio" name="answer" value="A2">
                  <span class="self-scale-circle" data-size="large"></span>
                </label>
                <label class="self-scale-option" aria-label="やや賛成">
                  <input type="radio" name="answer" value="A1">
                  <span class="self-scale-circle" data-size="medium"></span>
                </label>
                <label class="self-scale-option" aria-label="どちらでもない">
                  <input type="radio" name="answer" value="N0">
                  <span class="self-scale-circle" data-size="small"></span>
                </label>
                <label class="self-scale-option" aria-label="やや反対">
                  <input type="radio" name="answer" value="B1">
                  <span class="self-scale-circle" data-size="medium"></span>
                </label>
                <label class="self-scale-option" aria-label="強く反対">
                  <input type="radio" name="answer" value="B2">
                  <span class="self-scale-circle" data-size="large"></span>
                </label>
              </div>
              <div class="self-scale-labels" aria-label="回答の向き">
                <span class="self-scale-label">
                  <strong>賛成</strong>
                </span>
                <span class="self-scale-label">
                  <strong>どちらでもない</strong>
                </span>
                <span class="self-scale-label">
                  <strong>反対</strong>
                </span>
              </div>
            </fieldset>
          </form>
        </section>

        <footer class="self-bottom">
          <p id="self-status" class="status" role="status" aria-live="polite"></p>
          <button id="submit-answer" class="self-next-button" form="answer-form" type="submit" disabled>次へ</button>
          <section class="self-generation-panel" aria-labelledby="generation-title">
            <p id="job-status" class="self-job-status">生成ジョブはありません</p>
            <div class="self-utility-row">
              <button id="enable-notifications" class="self-secondary-button" type="button">通知</button>
              <button id="request-generation" class="self-secondary-button" type="button">質問を追加</button>
            </div>
            <span id="generation-title" class="visually-hidden">質問生成</span>
          </section>
        </footer>
      </section>
    </main>
  </body>
</html>`;
}

function renderMemosPage({ embedded = false } = {}) {
  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Memo</title>
    <link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icons/icon-192.png">
    <meta name="theme-color" content="#111111">
    <link rel="stylesheet" href="/assets/capture.css">
    <script type="module" src="/assets/memos.js"></script>
  </head>
  <body class="self-body">
    <main id="memos-app" class="self-screen">
      <section class="vault-view-stage" aria-labelledby="memo-page-title">
        <header class="self-topbar">
          <h1 id="memo-page-title">Memo</h1>
          ${renderModeSwitch("memos", "", embedded)}
        </header>

        <section id="memo-list-view" class="vault-content memo-list-view">
          <section class="view-section" aria-labelledby="memo-filter-title">
            <div class="view-section-header">
              <h2 id="memo-filter-title">ステータス</h2>
            </div>
            <div class="memo-filter-grid">
              <fieldset class="target-control">
                <legend class="visually-hidden">ステータス</legend>
                <div class="segments">
                  <label><input type="radio" name="memo_status" value="all" checked><span>すべて</span></label>
                  <label><input type="radio" name="memo_status" value="inbox"><span>未完了</span></label>
                  <label><input type="radio" name="memo_status" value="done"><span>完了</span></label>
                </div>
              </fieldset>

              <fieldset class="target-control">
                <legend class="target-label">期間</legend>
                <div class="memo-date-row">
                  <label class="field-row">
                    <span>開始日</span>
                    <input id="memo-date-from" type="date" aria-label="開始日">
                  </label>
                  <span>〜</span>
                  <label class="field-row">
                    <span>終了日</span>
                    <input id="memo-date-to" type="date" aria-label="終了日">
                  </label>
                </div>
              </fieldset>

              <fieldset class="target-control">
                <legend class="target-label">保存先</legend>
                <div class="segments">
                  <label><input type="radio" name="memo_target" value="all" checked><span>すべて</span></label>
                  <label><input type="radio" name="memo_target" value="journal"><span>Journal</span></label>
                  <label><input type="radio" name="memo_target" value="knowledge"><span>Knowledge</span></label>
                </div>
              </fieldset>
            </div>
          </section>

          <section class="view-section" aria-labelledby="memo-list-title">
            <div class="memo-list-header">
              <h2 id="memo-list-title">Memo 一覧</h2>
              <span id="memo-count">0件</span>
            </div>
            <div id="memo-list" class="memo-list"></div>
          </section>
        </section>

        <section id="memo-detail-view" class="memo-detail-view" aria-labelledby="memo-detail-title" hidden>
          <button id="memo-detail-back" class="memo-detail-back" type="button">‹ 一覧に戻る</button>
          <h2 id="memo-detail-title" class="memo-detail-title"></h2>
          <div class="memo-detail-meta">
            <p><span>キャプチャ日</span><time id="memo-detail-date"></time></p>
            <p><span>保存先</span><strong id="memo-detail-target"></strong></p>
            <p><span>ソースURL</span><span id="memo-detail-source"></span></p>
          </div>
          <pre id="memo-detail-body" class="memo-detail-body"></pre>
          <div class="memo-detail-actions">
            <button id="memo-detail-primary" class="memo-primary-button" type="button">完了にする</button>
          </div>
        </section>

        <p id="memo-status" class="status" role="status" aria-live="polite"></p>
      </section>
    </main>
  </body>
</html>`;
}

function renderAnswersPage({ embedded = false } = {}) {
  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>回答</title>
    <link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icons/icon-192.png">
    <meta name="theme-color" content="#111111">
    <link rel="stylesheet" href="/assets/capture.css">
    <script type="module" src="/assets/answers.js"></script>
  </head>
  <body class="self-body">
    <main id="answers-app" class="self-screen">
      <section class="vault-view-stage" aria-labelledby="answers-page-title">
        <header class="self-topbar">
          <h1 id="answers-page-title">回答</h1>
          ${renderModeSwitch("answers", "", embedded)}
        </header>

        <section class="answer-content">
          <section class="view-section" aria-labelledby="answer-summary-title">
            <div class="view-section-header">
              <h2 id="answer-summary-title">サマリー</h2>
              <span id="answers-updated-at"></span>
            </div>
            <div class="answer-summary-grid">
              <p id="answered-metric" class="answer-summary-item"><span>回答済み</span><strong>0</strong></p>
              <p id="coverage-metric" class="answer-summary-item"><span>輪郭が出たテーマ</span><strong>0</strong></p>
              <p id="conditional-metric" class="answer-summary-item"><span>条件差</span><strong>0</strong></p>
            </div>
          </section>

          <section class="view-section" aria-labelledby="summary-signal-title">
            <div class="answer-section-header">
              <h2 id="summary-signal-title">自己像の要約</h2>
            </div>
            <div id="summary-signal-list" class="summary-signal-grid"></div>
          </section>

          <section class="view-section" aria-labelledby="trait-title">
            <div class="answer-section-header">
              <h2 id="trait-title">心理特性</h2>
              <span>抽象軸別</span>
            </div>
            <div id="trait-radar" class="trait-radar" aria-label="心理特性レーダー"></div>
            <div id="trait-list" class="profile-cluster-list trait-list"></div>
          </section>

          <section class="view-section" aria-labelledby="cluster-title">
            <div class="answer-section-header">
              <h2 id="cluster-title">自己理解マップ</h2>
              <span>親テーマ別</span>
            </div>
            <div id="cluster-list" class="profile-cluster-list"></div>
          </section>

          <section class="view-section" aria-labelledby="distribution-title">
            <div class="answer-section-header">
              <h2 id="distribution-title">回答スタイル</h2>
            </div>
            <div class="answer-distribution">
              <div id="answer-donut" class="answer-donut" data-center="0&#10;回答" aria-label="回答スタイル"></div>
              <div id="answer-legend" class="answer-legend"></div>
            </div>
          </section>

          <section class="view-section" aria-labelledby="answer-log-title">
            <div class="answer-section-header">
              <h2 id="answer-log-title">最近の回答ログ</h2>
            </div>
            <div id="answer-log-list" class="answer-log-list"></div>
          </section>

          <section class="view-section" aria-labelledby="insight-title">
            <div class="answer-section-header">
              <h2 id="insight-title">インサイト</h2>
            </div>
            <ul id="insight-list" class="insight-list"></ul>
          </section>
        </section>

        <p id="answer-status" class="status" role="status" aria-live="polite"></p>
      </section>
    </main>
</body>
</html>`;
}

function renderStudyPage({ embedded = false } = {}) {
  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>学習</title>
    <link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icons/icon-192.png">
    <meta name="theme-color" content="#111111">
    <link rel="stylesheet" href="/assets/capture.css">
    <script type="module" src="/assets/study.js"></script>
  </head>
  <body class="self-body">
    <main id="study-app" class="self-screen">
      <section class="vault-view-stage" aria-labelledby="study-page-title">
        <header class="self-topbar">
          <h1 id="study-page-title">学習</h1>
          ${renderModeSwitch("study", "", embedded)}
        </header>

        <section id="study-deck-view" class="vault-content study-deck-view">
          <section class="view-section" aria-labelledby="study-deck-title">
            <div class="view-section-header">
              <h2 id="study-deck-title">デッキ</h2>
              <span id="study-deck-count">0件</span>
            </div>
            <div id="study-deck-list" class="study-deck-grid"></div>
          </section>
        </section>

        <section id="study-session-view" class="vault-content study-session-view" hidden>
          <section class="view-section" aria-labelledby="study-session-title">
            <div class="study-session-header">
              <button id="study-back-to-decks" class="study-secondary-button" type="button">デッキ一覧へ戻る</button>
              <h2 id="study-session-title" class="study-session-title">学習</h2>
            </div>
            <header class="self-progress" aria-label="学習進捗">
              <span id="study-progress-label" class="self-progress-label">0 / 0</span>
              <div class="self-progress-track" aria-hidden="true">
                <span id="study-progress-fill" class="self-progress-fill"></span>
              </div>
            </header>
          </section>

          <section class="view-section" aria-labelledby="study-choice-title">
            <section id="study-choice-panel" class="study-choice-panel" aria-labelledby="study-choice-title" hidden>
              <h3 id="study-choice-title" class="visually-hidden">確認問題</h3>
              <span id="study-question-type" class="study-question-type"></span>
              <p id="study-question" class="study-question"></p>
              <div id="study-question-code-block" class="study-question-code-block" hidden>
                <span class="study-example-label">コード</span>
                <pre id="study-question-code" class="study-example-code"></pre>
              </div>
              <div id="study-choice-list" class="study-choice-list"></div>
              <div id="study-research-panel" class="study-research-panel" hidden>
                <span id="study-research-title" class="study-research-title"></span>
                <div id="study-research-list" class="study-doc-link-list"></div>
              </div>
            </section>
            <div id="study-lesson-panel" class="study-lesson-panel">
              <article class="study-card">
                <p id="study-card-front" class="study-card-front"></p>
                <div id="study-answer-panel" hidden>
                  <p id="study-card-back" class="study-card-back"></p>
                  <div id="study-example-panel" class="study-example-panel" hidden>
                    <div class="study-example-block">
                      <span class="study-example-label">コード</span>
                      <pre id="study-card-example-code" class="study-example-code"></pre>
                    </div>
                    <div id="study-example-output-block" class="study-example-block" hidden>
                      <span class="study-example-label">出力</span>
                      <pre id="study-card-example-output" class="study-example-output"></pre>
                    </div>
                  </div>
                  <div id="study-answer-docs-panel" class="study-answer-docs-panel" hidden>
                    <span class="study-example-label">公式ドキュメント</span>
                    <div id="study-answer-docs-list" class="study-doc-link-list"></div>
                  </div>
                </div>
                <div id="study-card-tags" class="study-tag-row"></div>
              </article>
            </div>
            <section id="study-result-panel" class="study-result-panel" role="status" aria-live="polite" aria-atomic="true" hidden>
              <p id="study-result-title" class="study-result-title"></p>
              <p id="study-result-detail" class="study-result-detail"></p>
              <div class="study-card-actions">
                <button id="study-next-card" class="study-primary-button" type="button" hidden>次の問題</button>
                <button id="study-repeat-card" class="study-secondary-button" type="button" hidden>この問題をもう一度</button>
              </div>
            </section>
          </section>

          <section id="study-summary" class="view-section" aria-labelledby="study-summary-title" hidden>
            <div class="answer-section-header">
              <h2 id="study-summary-title">結果</h2>
            </div>
            <div id="study-summary-list" class="study-summary-list"></div>
            <div class="study-summary-actions">
              <button id="study-summary-back" class="study-primary-button" type="button">デッキ一覧へ戻る</button>
            </div>
          </section>
        </section>

        <p id="study-status" class="status" role="status" aria-live="polite"></p>
      </section>
    </main>
  </body>
</html>`;
}

function manifestResponse() {
  return new Response(JSON.stringify({
    id: "/",
    name: "キャリアVault Capture",
    short_name: "Vault Capture",
    description: "Obsidian のキャリアVaultへメモとURLをすばやく保存するためのキャプチャ画面です。",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#111111",
    background_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcuts: [
      { name: "学習", short_name: "学習", url: "/study", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
    share_target: {
      action: "/share",
      method: "POST",
      enctype: "application/x-www-form-urlencoded",
      params: {
        title: "title",
        text: "text",
        url: "url",
      },
    },
  }), {
    status: 200,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function htmlResponse(body, status = 200, extraHeaders = {}) {
  return textResponse(body, "text/html; charset=utf-8", status, extraHeaders);
}

function textResponse(body, contentType, status = 200, extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: {
      ...SECURITY_HEADERS,
      ...extraHeaders,
      "Content-Type": contentType,
    },
  });
}

function binaryResponse(body, contentType) {
  return new Response(body, {
    status: 200,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400",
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

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function base64UrlEncode(value) {
  const bytes = new TextEncoder().encode(value);
  return base64UrlEncodeBytes(bytes);
}

function base64UrlEncodeBytes(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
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
