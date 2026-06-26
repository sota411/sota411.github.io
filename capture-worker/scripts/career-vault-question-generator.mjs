#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import webPush from "web-push";

const VAULT_DIR = process.env.CAREER_VAULT_DIR || "/home/sota411/Documents/Obsidian Vault/キャリア設計";
const QUESTION_BANK_PATH = "02_work/vault_ops/自己理解質問バンク.md";
const ANALYSIS_AXIS_CATALOG_PATH = "02_work/vault_ops/自己理解分析軸カタログ.md";
const QUESTION_LOG_PATH = "00_self/identity/自己理解質問ログ.md";
const PROFILE_PATH = "00_self/identity/自己理解プロフィール.md";
const ASSESSMENT_STATE_PATH = "00_self/identity/自己理解アセスメント状態.md";
const GENERATION_JOBS_PATH = "02_work/vault_ops/自己理解質問生成ジョブ.md";
const SUBSCRIPTIONS_PATH = "02_work/vault_ops/自己理解通知購読.md";
const LOOP_PROMPT_PATH = "02_work/vault_ops/自己理解質問生成_loop.md";
const REFERENCE_NOTE_PATHS = [
  "00_self/identity/価値観_面接軸.md",
  "01_direction/criteria/企業選びの軸.md",
  "01_direction/vision/将来像.md",
  "00_self/feedback/企業FBまとめ.md",
];
const PROMPT_CONTEXT_PATHS = [
  ANALYSIS_AXIS_CATALOG_PATH,
  QUESTION_LOG_PATH,
  PROFILE_PATH,
  ASSESSMENT_STATE_PATH,
  ...REFERENCE_NOTE_PATHS,
];
const ALLOWED_DIFF_PATHS = new Set([QUESTION_BANK_PATH, PROFILE_PATH, ASSESSMENT_STATE_PATH, GENERATION_JOBS_PATH]);
const TARGET_TOTAL = 12;
const TARGET_TRUNK = 8;
const TARGET_BRANCH = 4;
const CODEX_EXEC_TIMEOUT_MS = parseCodexExecTimeoutMs(process.env.CODEX_EXEC_TIMEOUT_MS);
const CODEX_EXEC_HELP_TIMEOUT_MS = parsePositiveIntegerEnv(
  process.env.CODEX_EXEC_HELP_TIMEOUT_MS,
  10000,
  "CODEX_EXEC_HELP_TIMEOUT_MS",
);
const REQUIRED_CODEX_EXEC_FLAGS = ["--ignore-user-config", "--ignore-rules", "--sandbox", "-C", "--output-last-message"];
const DEFAULT_CODEX_CANDIDATES = [
  "codex",
  `${homedir()}/.npm-global/bin/codex`,
  `${homedir()}/.local/bin/codex`,
  "/usr/local/bin/codex",
  "/usr/bin/codex",
];
const QUESTION_BANK_HEADER = `# 自己理解質問バンク

## 未回答キュー

| id | status | domain | theme | coverage_role | parent_id | axis | analysis_axis_id | agree_pole_id | disagree_pole_id | tags | question_text | pole_a | pole_b | agree_meaning | disagree_meaning | question_intent | source_context | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
`;
const GENERATION_JOBS_HEADER = `# 自己理解質問生成ジョブ

| id | status | requested_at | completed_at | result | message |
| --- | --- | --- | --- | --- | --- |
`;

async function main() {
  process.chdir(VAULT_DIR);
  await runGenerator({
    ensureCleanWorktree,
    syncRepository: () => {
      run("git", ["fetch", "--prune"]);
      run("git", ["pull", "--ff-only"]);
    },
    loadJobState,
    updateSelfUnderstandingProfile,
    updateSelfUnderstandingAssessmentState,
    updateJob,
    generateQuestions,
    appendQuestions,
    commitAndPush,
    sendCompletionNotifications,
    log: console.log,
  });
}

export async function runGenerator(deps) {
  deps.ensureCleanWorktree();
  deps.syncRepository();

  const jobState = deps.loadJobState();
  const job = jobState.jobs.find((item) => item.status === "queued");
  if (!job) {
    const profileUpdated = deps.updateSelfUnderstandingProfile();
    const assessmentStateUpdated = deps.updateSelfUnderstandingAssessmentState();
    if (profileUpdated || assessmentStateUpdated) {
      deps.commitAndPush("docs: 自己理解状態を更新");
    }
    deps.log("no queued self-understanding generation job");
    return { status: "no-job", profileUpdated, assessmentStateUpdated };
  }

  deps.updateJob(job.id, "running", "", "codex exec で質問候補を生成中");
  let generated = [];
  try {
    deps.updateSelfUnderstandingProfile();
    deps.updateSelfUnderstandingAssessmentState();
    generated = deps.generateQuestions(job.id);
    deps.appendQuestions(generated);
    deps.updateSelfUnderstandingProfile();
    deps.updateSelfUnderstandingAssessmentState();
    deps.updateJob(job.id, "completed", `added:${generated.length}`, "質問バンクを補充しました");
  } catch (error) {
    deps.updateJob(job.id, "failed", "error", tableSafeMessage(publicErrorMessage(error)));
    deps.commitAndPush(`chore: 自己理解質問生成ジョブ失敗を記録 ${job.id}`);
    throw error;
  }
  deps.commitAndPush(`feat: 自己理解質問を補充 ${job.id}`);
  await deps.sendCompletionNotifications(job.id, generated.length);
  return { status: "completed", jobId: job.id, addedCount: generated.length };
}

function ensureCleanWorktree() {
  run("git", ["rev-parse", "--is-inside-work-tree"]);
  const status = capture("git", ["status", "--porcelain=v1", "--untracked-files=all"]);
  if (status.trim()) {
    throw new Error(`working tree is not clean; refusing to generate\n${status}`);
  }
}

function generateQuestions(jobId) {
  const bank = parseQuestionBank(readVaultFile(QUESTION_BANK_PATH, QUESTION_BANK_HEADER));
  const analysisCatalog = parseAnalysisCatalog(readVaultFile(ANALYSIS_AXIS_CATALOG_PATH, ""));
  const analysisIndex = buildAnalysisCatalogIndex(analysisCatalog);
  const answeredIds = new Set(parseAnswerLog(readVaultFile(QUESTION_LOG_PATH, "")).map((item) => item.id));
  const remaining = bank.filter((question) => question.status === "queued" && !answeredIds.has(question.id));
  const request = generationRequest(remaining);
  const prompt = buildCodexPrompt({ jobId, bank, remaining, request, analysisCatalog });
  const outputDir = mkdtempSync(join(tmpdir(), "career-vault-codex-"));
  const outputPath = join(outputDir, "last-message.txt");
  try {
    const codex = resolveCodexExec();
    const result = spawnSync(codex.command, codexExecArgs(VAULT_DIR, outputPath), {
      input: prompt,
      encoding: "utf8",
      maxBuffer: 1024 * 1024 * 8,
      timeout: CODEX_EXEC_TIMEOUT_MS,
    });
    if (result.error) {
      throw new Error(`codex exec failed: ${result.error.message}`);
    }
    if (result.status !== 0) {
      throw new Error(`codex exec failed: ${result.stderr || result.stdout}`);
    }
    const questions = JSON.parse(extractJson(readFileSync(outputPath, "utf8")));
    return validateGeneratedQuestions(assignQuestionIds(questions, bank), request, bank, analysisIndex);
  } finally {
    rmSync(outputDir, { recursive: true, force: true });
  }
}

export function codexExecArgs(vaultDir = VAULT_DIR, outputPath) {
  return [
    "exec",
    "--ignore-user-config",
    "--ignore-rules",
    "-C",
    vaultDir,
    "--sandbox",
    "read-only",
    ...(outputPath ? ["--output-last-message", outputPath] : []),
    "-",
  ];
}

export function codexCommandCandidates(env = process.env) {
  return uniqueStrings([
    env.CODEX_BIN?.trim() || "",
    ...splitCodexCandidates(env.CAREER_VAULT_CODEX_CANDIDATES),
    ...DEFAULT_CODEX_CANDIDATES,
  ].filter(Boolean));
}

function splitCodexCandidates(value) {
  return value ? value.split(":").map((item) => item.trim()).filter(Boolean) : [];
}

function uniqueStrings(values) {
  return [...new Set(values)];
}

export function missingCodexExecFeatures(helpText) {
  return REQUIRED_CODEX_EXEC_FLAGS.filter((flag) => !String(helpText).includes(flag));
}

export function resolveCodexExec({
  candidates = codexCommandCandidates(),
  runHelp = codexExecHelp,
} = {}) {
  const failures = [];
  for (const command of candidates) {
    const result = runHelp(command);
    if (result.error) {
      failures.push(`${command}: ${result.error.message}`);
      continue;
    }
    if (result.status !== 0) {
      failures.push(`${command}: help exited ${result.status}: ${oneLine(result.stderr || result.stdout)}`);
      continue;
    }
    const helpText = `${result.stdout || ""}\n${result.stderr || ""}`;
    const missing = missingCodexExecFeatures(helpText);
    if (missing.length) {
      failures.push(`${command}: missing ${missing.join(", ")}`);
      continue;
    }
    return { command };
  }
  throw new Error(`no compatible codex exec found; checked ${failures.join("; ")}`);
}

function codexExecHelp(command) {
  return spawnSync(command, ["exec", "--help"], {
    encoding: "utf8",
    timeout: CODEX_EXEC_HELP_TIMEOUT_MS,
  });
}

export function parseCodexExecTimeoutMs(value) {
  return parsePositiveIntegerEnv(value, 600000, "CODEX_EXEC_TIMEOUT_MS");
}

function parsePositiveIntegerEnv(value, defaultValue, name) {
  if (value === undefined || value === "") {
    return defaultValue;
  }
  const timeoutMs = Number.parseInt(value, 10);
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 || String(timeoutMs) !== value) {
    throw new Error(`${name} must be a positive integer in milliseconds`);
  }
  return timeoutMs;
}

function oneLine(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
}

function generationRequest(remaining) {
  const currentTrunk = remaining.filter((question) => question.coverage_role === "trunk").length;
  const currentBranch = remaining.filter((question) => question.coverage_role === "branch").length;
  let trunk = Math.max(0, TARGET_TRUNK - currentTrunk);
  let branch = Math.max(0, TARGET_BRANCH - currentBranch);
  if (remaining.length >= TARGET_TOTAL && trunk + branch === 0) {
    trunk = 2;
    branch = 2;
  }
  while (remaining.length + trunk + branch < TARGET_TOTAL) {
    if (trunk < branch * 2) {
      trunk += 1;
    } else {
      branch += 1;
    }
  }
  return { trunk, branch, total: trunk + branch };
}

export function buildCodexPrompt({ jobId, bank, remaining, request, analysisCatalog, readFile = readVaultFile }) {
  const basePrompt = readFile(LOOP_PROMPT_PATH, "");
  const contextFiles = PROMPT_CONTEXT_PATHS.map((path) => `## ${path}\n\n${readFile(path, "")}`).join("\n\n");
  const catalog = analysisCatalog || parseAnalysisCatalog(readFile(ANALYSIS_AXIS_CATALOG_PATH, ""));
  const activeAxes = catalog.axes.filter((axis) => axis.status === "active");
  const activeTags = catalog.tags.filter((tag) => tag.status === "active");
  return `${basePrompt}

# 今回の生成ジョブ

- job_id: ${jobId}
- 必要な幹質問数: ${request.trunk}
- 必要な枝質問数: ${request.branch}
- 合計: ${request.total}

# 未回答質問の現在値

${JSON.stringify(remaining, null, 2)}

# 質問バンク全体

${JSON.stringify(bank, null, 2)}

# 利用できる分析軸

${JSON.stringify(activeAxes, null, 2)}

# 利用できる補助タグ

${JSON.stringify(activeTags, null, 2)}

# 参照文脈

${contextFiles}

# 出力形式

次の JSON 配列だけを返してください。Markdown, 説明文, コードフェンスは禁止です。
各要素は domain, theme, coverage_role, parent_id, axis, analysis_axis_id, agree_pole_id, disagree_pole_id, tags, question_text, pole_a, pole_b, agree_meaning, disagree_meaning, question_intent, source_context を持たせてください。
coverage_role は trunk または branch だけです。
analysis_axis_id は「利用できる分析軸」の active な analysisAxisId だけを使ってください。
agree_pole_id と disagree_pole_id は、その analysis_axis_id に属する poleAId または poleBId だけを使ってください。
agree_pole_id と disagree_pole_id は同じ値にしてはいけません。
tags は「利用できる補助タグ」の active な tagId をカンマ区切り文字列で1つ以上入れてください。
question_text は、回答者が賛成または反対を選べる単一の意見文にしてください。「どちらですか」「A/B」の比較質問は禁止です。
question_text は、賛成側にも反対側にも合理的な利点と代償があるトレードオフ命題にしてください。
人によって賛成と反対が自然に割れる問いにしてください。既存ノートの自己像をそのまま肯定するだけの質問は禁止です。
「外せない」「必要である」「大事である」だけで終わる一方向の肯定文は禁止です。
pole_a は必ず「賛成」、pole_b は必ず「反対」にしてください。
agree_meaning は賛成した時に選んだ価値観を、disagree_meaning は反対した時に選んだ価値観を、自然な短い名詞句で書いてください。
agree_meaning と disagree_meaning に「賛成」「反対」「A側」「B側」「どちらでもない」などの回答操作名を入れることは禁止です。
表示に使われる文言は、造語や四字熟語風の圧縮表現ではなく、自然な日本語にしてください。
A2 は強く賛成、A1 はやや賛成、N0 はどちらでもない、B1 はやや反対、B2 は強く反対を意味します。
`;
}

export function assignQuestionIds(questions, bank) {
  const today = tokyoDateCompact(new Date());
  const maxSerial = bank
    .map((question) => question.id)
    .filter((id) => id.startsWith(`SQ-${today}-`))
    .map((id) => Number(id.slice(-3)))
    .filter((value) => Number.isInteger(value))
    .reduce((max, value) => Math.max(max, value), 0);
  return questions.map((question, index) => ({
    ...question,
    id: `SQ-${today}-${String(maxSerial + index + 1).padStart(3, "0")}`,
    status: "queued",
    created_at: tokyoDate(new Date()),
  }));
}

export function validateGeneratedQuestions(questions, request, bank, analysisIndex = buildAnalysisCatalogIndex(parseAnalysisCatalog(readVaultFile(ANALYSIS_AXIS_CATALOG_PATH, "")))) {
  if (!Array.isArray(questions) || questions.length !== request.total) {
    throw new Error("generated question count is invalid");
  }
  const trunk = questions.filter((question) => question.coverage_role === "trunk").length;
  const branch = questions.filter((question) => question.coverage_role === "branch").length;
  if (trunk !== request.trunk || branch !== request.branch) {
    throw new Error("generated question trunk/branch quota is invalid");
  }
  const required = [
    "id",
    "status",
    "domain",
    "theme",
    "coverage_role",
    "parent_id",
    "axis",
    "analysis_axis_id",
    "agree_pole_id",
    "disagree_pole_id",
    "tags",
    "question_text",
    "pole_a",
    "pole_b",
    "agree_meaning",
    "disagree_meaning",
    "question_intent",
    "source_context",
    "created_at",
  ];
  const existingIds = new Set(bank.map((question) => question.id));
  const generatedIds = new Set();
  for (const question of questions) {
    for (const field of required) {
      assertTableCell(question[field], field);
    }
    for (const field of required.filter((item) => item !== "parent_id")) {
      assertNonEmptyTableCell(question[field], field);
    }
    if (!/^SQ-\d{8}-\d{3}$/.test(question.id)) {
      throw new Error("id is invalid");
    }
    if (generatedIds.has(question.id) || existingIds.has(question.id)) {
      throw new Error("id is duplicated");
    }
    generatedIds.add(question.id);
    if (question.status !== "queued") {
      throw new Error("status is invalid");
    }
    assertAgreeDisagreeQuestionText(question.question_text);
    assertNonOneSidedQuestionText(question.question_text);
    if (question.pole_a !== "賛成") {
      throw new Error("pole_a must be 賛成");
    }
    if (question.pole_b !== "反対") {
      throw new Error("pole_b must be 反対");
    }
    assertMeaningLabel(question.agree_meaning, "agree_meaning");
    assertMeaningLabel(question.disagree_meaning, "disagree_meaning");
    validateQuestionAnalysisRefs(question, analysisIndex);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(question.created_at)) {
      throw new Error("created_at is invalid");
    }
    if (question.coverage_role !== "trunk" && question.coverage_role !== "branch") {
      throw new Error("coverage_role is invalid");
    }
    if (question.coverage_role === "trunk" && question.parent_id) {
      throw new Error("trunk parent_id must be empty");
    }
    if (question.coverage_role === "branch" && !existingIds.has(question.parent_id)) {
      throw new Error("branch parent_id must reference an existing question");
    }
  }
  return questions;
}

function appendQuestions(questions) {
  const current = readVaultFile(QUESTION_BANK_PATH, QUESTION_BANK_HEADER);
  const lines = questions.map((question) => `| ${[
    question.id,
    question.status,
    question.domain,
    question.theme,
    question.coverage_role,
    question.parent_id,
    question.axis,
    question.analysis_axis_id,
    question.agree_pole_id,
    question.disagree_pole_id,
    question.tags,
    question.question_text,
    question.pole_a,
    question.pole_b,
    question.agree_meaning,
    question.disagree_meaning,
    question.question_intent,
    question.source_context,
    question.created_at,
  ].map(assertTableCell).join(" | ")} |`);
  writeVaultFile(QUESTION_BANK_PATH, `${current.replace(/\s*$/, "\n")}${lines.join("\n")}\n`);
}

function updateSelfUnderstandingProfile() {
  const bank = parseQuestionBank(readVaultFile(QUESTION_BANK_PATH, QUESTION_BANK_HEADER));
  const analysisCatalog = parseAnalysisCatalog(readVaultFile(ANALYSIS_AXIS_CATALOG_PATH, ""));
  const answers = parseAnswerLog(readVaultFile(QUESTION_LOG_PATH, ""));
  const content = renderSelfUnderstandingProfile({ bank, answers, analysisCatalog });
  const current = readVaultFile(PROFILE_PATH, "");
  if (current.trim() !== content.trim()) {
    writeVaultFile(PROFILE_PATH, content);
    return true;
  }
  return false;
}

function updateSelfUnderstandingAssessmentState() {
  const bank = parseQuestionBank(readVaultFile(QUESTION_BANK_PATH, QUESTION_BANK_HEADER));
  const analysisCatalog = parseAnalysisCatalog(readVaultFile(ANALYSIS_AXIS_CATALOG_PATH, ""));
  const answers = parseAnswerLog(readVaultFile(QUESTION_LOG_PATH, ""));
  const notes = REFERENCE_NOTE_PATHS.map((path) => ({
    path,
    content: readVaultFile(path, ""),
  }));
  const content = renderSelfUnderstandingAssessmentState({ bank, answers, notes, analysisCatalog });
  const current = readVaultFile(ASSESSMENT_STATE_PATH, "");
  if (current.trim() !== content.trim()) {
    writeVaultFile(ASSESSMENT_STATE_PATH, content);
    return true;
  }
  return false;
}

function loadJobState() {
  const content = readVaultFile(GENERATION_JOBS_PATH, GENERATION_JOBS_HEADER);
  return {
    content,
    jobs: parseGenerationJobs(content),
  };
}

function updateJob(jobId, status, result, message) {
  const state = loadJobState();
  const now = new Date().toISOString();
  const rows = state.jobs.map((job) => {
    if (job.id !== jobId) {
      return job;
    }
    return {
      ...job,
      status,
      completed_at: status === "completed" || status === "failed" ? now : job.completed_at,
      result,
      message,
    };
  });
  const content = `${GENERATION_JOBS_HEADER}${rows.map((job) => `| ${[
    job.id,
    job.status,
    job.requested_at,
    job.completed_at,
    job.result,
    job.message,
  ].map(assertTableCell).join(" | ")} |`).join("\n")}\n`;
  writeVaultFile(GENERATION_JOBS_PATH, content);
}

function commitAndPush(message) {
  const changed = changedWorktreePaths();
  for (const path of changed) {
    if (!ALLOWED_DIFF_PATHS.has(path)) {
      throw new Error(`allowlist violation: ${path}`);
    }
  }
  if (!changed.length) {
    return;
  }
  run("git", ["add", ...changed]);
  run("git", ["commit", "-m", message]);
  run("git", ["push"]);
}

function changedWorktreePaths() {
  return parsePorcelainPaths(capture("git", ["-c", "core.quotepath=false", "status", "--porcelain=v1", "--untracked-files=all"]));
}

export function parsePorcelainPaths(output) {
  return output
    .replace(/\n$/, "")
    .split(/\n/)
    .filter(Boolean)
    .map(parsePorcelainPath);
}

export function parsePorcelainPath(line) {
  const path = line.replace(/^.. /, "").trim();
  return path.includes(" -> ") ? path.split(" -> ").pop() : path;
}

async function sendCompletionNotifications(jobId, addedCount) {
  if (!process.env.VAPID_SUBJECT || !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    console.error("VAPID env is missing; skipping push notifications");
    return;
  }
  const subscriptions = parseNotificationSubscriptions(readVaultFile(SUBSCRIPTIONS_PATH, ""));
  if (!subscriptions.length) {
    return;
  }
  webPush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  const payload = JSON.stringify({
    title: "自己理解質問",
    body: `${addedCount}件の質問を追加しました`,
    url: "/self-understanding",
    jobId,
  });
  const results = await Promise.allSettled(
    subscriptions.map((subscription) => webPush.sendNotification(subscription, payload)),
  );
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("push notification failed", publicErrorMessage(result.reason));
    }
  }
}

function parseQuestionBank(content) {
  return parseMarkdownRows(content)
    .filter((columns) => columns[0] !== "id")
    .map((columns) => {
      if (columns.length !== 19) {
        throw new Error("question bank schema is invalid");
      }
      return {
        id: columns[0],
        status: columns[1],
        domain: columns[2],
        theme: columns[3],
        coverage_role: columns[4],
        parent_id: columns[5],
        axis: columns[6],
        analysis_axis_id: columns[7],
        agree_pole_id: columns[8],
        disagree_pole_id: columns[9],
        tags: columns[10],
        question_text: columns[11],
        pole_a: columns[12],
        pole_b: columns[13],
        agree_meaning: columns[14],
        disagree_meaning: columns[15],
        question_intent: columns[16],
        source_context: columns[17],
        created_at: columns[18],
      };
    });
}

export function parseAnalysisCatalog(content) {
  if (!content.trim()) {
    throw new Error("analysis axis catalog is missing");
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
    throw new Error("analysis axis catalog is incomplete");
  }
  return catalog;
}

export function buildAnalysisCatalogIndex(catalog) {
  const categoriesById = new Map();
  const activeAxesById = new Map();
  const activeTagsById = new Map();
  const seenAxisIds = new Set();
  const seenTagIds = new Set();
  for (const category of catalog.categories) {
    if (categoriesById.has(category.categoryId)) {
      throw new Error("analysis category is duplicated");
    }
    categoriesById.set(category.categoryId, category);
  }
  for (const tag of catalog.tags) {
    if (seenTagIds.has(tag.tagId)) {
      throw new Error("analysis tag is duplicated");
    }
    seenTagIds.add(tag.tagId);
    if (tag.status === "active") {
      activeTagsById.set(tag.tagId, tag);
    }
  }
  for (const axis of catalog.axes) {
    if (seenAxisIds.has(axis.analysisAxisId)) {
      throw new Error("analysis axis is duplicated");
    }
    seenAxisIds.add(axis.analysisAxisId);
    const category = categoriesById.get(axis.categoryId);
    if (!category) {
      throw new Error("analysis axis references an unknown category");
    }
    if (axis.poleAId === axis.poleBId) {
      throw new Error("analysis axis poles must be different");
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

function validateQuestionAnalysisRefs(question, analysisIndex) {
  const axis = analysisIndex.activeAxesById.get(question.analysis_axis_id);
  if (!axis) {
    throw new Error("analysis_axis_id is unknown");
  }
  if (!axis.polesById.has(question.agree_pole_id)) {
    throw new Error("agree_pole_id is invalid");
  }
  if (!axis.polesById.has(question.disagree_pole_id)) {
    throw new Error("disagree_pole_id is invalid");
  }
  if (question.agree_pole_id === question.disagree_pole_id) {
    throw new Error("agree_pole_id and disagree_pole_id must be different");
  }
  const tags = splitCatalogList(question.tags);
  if (!tags.length) {
    throw new Error("tags is required");
  }
  for (const tag of tags) {
    if (!analysisIndex.activeTagsById.has(tag)) {
      throw new Error("tags contains an unknown tag");
    }
  }
  return axis;
}

function parseAnswerLog(content) {
  return parseMarkdownRows(content)
    .filter((columns) => columns.length === 9)
    .filter((columns) => columns[0] !== "id")
    .map((columns) => ({
      id: columns[0],
      asked_at: columns[1],
      domain: columns[2],
      axis: columns[3],
      pole_a: columns[4],
      pole_b: columns[5],
      answer: columns[6],
      question_intent: columns[7],
      source_context: columns[8],
    }));
}

function parseGenerationJobs(content) {
  return parseMarkdownRows(content)
    .filter((columns) => columns.length === 6)
    .filter((columns) => columns[0] !== "id")
    .map((columns) => ({
      id: columns[0],
      status: columns[1],
      requested_at: columns[2],
      completed_at: columns[3],
      result: columns[4],
      message: columns[5],
    }));
}

function parseNotificationSubscriptions(content) {
  return parseMarkdownRows(content)
    .filter((columns) => columns.length === 7)
    .filter((columns) => columns[0] !== "id")
    .filter((columns) => columns[6] === "active")
    .map((columns) => ({
      endpoint: columns[2],
      keys: {
        p256dh: columns[3],
        auth: columns[4],
      },
    }));
}

function parseMarkdownRows(content) {
  return content.split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|") && line.endsWith("|"))
    .map((line) => line.slice(1, -1).split("|").map((column) => column.trim()))
    .filter((columns) => !columns.every((column) => /^:?-{3,}:?$/.test(column)));
}

export function renderSelfUnderstandingProfile({ bank, answers, analysisCatalog }) {
  const analysisIndex = buildAnalysisCatalogIndex(analysisCatalog);
  for (const question of bank) {
    validateQuestionAnalysisRefs(question, analysisIndex);
  }
  const evidenceAnswers = answers.filter(isAgreeDisagreeAnswer);
  const bankById = new Map(bank.map((question) => [question.id, question]));
  const answeredIds = new Set(evidenceAnswers.map((answer) => answer.id));
  const remaining = bank.filter((question) => question.status === "queued" && !answeredIds.has(question.id));
  const axisSummaries = summarizeAnswersByAnalysisAxis({ answers: evidenceAnswers, bankById, analysisIndex });
  const strongTrends = axisSummaries.filter((summary) => summary.direction !== "mixed" && summary.direction !== "neutral");
  const unstableAxes = axisSummaries.filter((summary) => summary.n0 > 0 || (summary.aTotal > 0 && summary.bTotal > 0));
  const answeredAxes = new Set(axisSummaries.map((summary) => summary.analysisAxisId));
  const bankTrunkAxes = new Set(bank.filter((question) => question.coverage_role === "trunk").map((question) => question.analysis_axis_id));
  const unexploredTrunks = [...analysisIndex.activeAxesById.values()]
    .filter((axis) => !answeredAxes.has(axis.analysisAxisId))
    .map((axis) => ({
      axis: axis.analysisAxisId,
      label: axis.label,
      queued: bankTrunkAxes.has(axis.analysisAxisId) ? "queued" : "missing",
    }));
  const recentAnswers = evidenceAnswers.slice(-10).reverse();

  return `# 自己理解プロフィール

## 運用方針

- このファイルは回答ログと質問バンクから機械生成する。
- 回答者の負担を増やさず、選択して次へ進む回答だけを一次情報にする。
- リセット前の旧A/B回答は、プロフィールの根拠として扱わない。
- 判断根拠は質問IDで示し、心理診断名や適性職種は断定しない。
- 手編集ではなく、生成スクリプトで更新する。

## 集計

| metric | value |
| --- | --- |
| answered_total | ${evidenceAnswers.length} |
| question_bank_total | ${bank.length} |
| unanswered_total | ${remaining.length} |
| unanswered_trunk | ${remaining.filter((question) => question.coverage_role === "trunk").length} |
| unanswered_branch | ${remaining.filter((question) => question.coverage_role === "branch").length} |
| source_updated_through | ${profileCell(latestAnsweredDate(evidenceAnswers))} |

## 分析軸別分布

| analysis_axis_id | category | label | pole_a | pole_b | A2 | A1 | N0 | B1 | B2 | total | selected_poles | evidence_ids |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${axisSummaries.map((summary) => `| ${[
    summary.analysisAxisId,
    summary.categoryLabel,
    summary.label,
    summary.poleALabel,
    summary.poleBLabel,
    summary.A2,
    summary.A1,
    summary.N0,
    summary.B1,
    summary.B2,
    summary.total,
    poleCountSummary(summary),
    summary.evidenceIds.join(","),
  ].map(profileCell).join(" | ")} |`).join("\n") || "| no_answers |  |  |  |  | 0 | 0 | 0 | 0 | 0 | 0 |  |  |"}

## 強い傾向

| analysis_axis_id | tendency | total | evidence_ids |
| --- | --- | --- | --- |
${strongTrends.map((summary) => `| ${[
    summary.analysisAxisId,
    summary.direction,
    summary.total,
    summary.evidenceIds.join(","),
  ].map(profileCell).join(" | ")} |`).join("\n") || "| no_strong_trend |  | 0 |  |"}

## 揺れている軸

| analysis_axis_id | signal | evidence_ids |
| --- | --- | --- |
${unstableAxes.map((summary) => `| ${[
    summary.analysisAxisId,
    unstableSignal(summary),
    summary.evidenceIds.join(","),
  ].map(profileCell).join(" | ")} |`).join("\n") || "| no_unstable_axis |  |  |"}

## 未探索の分析軸

| analysis_axis_id | label | bank_status |
| --- | --- | --- |
${unexploredTrunks.map((item) => `| ${[
    item.axis,
    item.label,
    item.queued,
  ].map(profileCell).join(" | ")} |`).join("\n") || "| no_unexplored_trunk |  |  |"}

## 最近の根拠質問

| id | asked_at | analysis_axis_id | local_axis | answer |
| --- | --- | --- | --- | --- |
${recentAnswers.map((answer) => `| ${[
    answer.id,
    answer.asked_at,
    bankById.get(answer.id)?.analysis_axis_id || "",
    answer.axis,
    answer.answer,
  ].map(profileCell).join(" | ")} |`).join("\n") || "| no_answers |  |  |  |  |"}
`;
}

export function renderSelfUnderstandingAssessmentState({ bank, answers, notes, analysisCatalog }) {
  const analysisIndex = buildAnalysisCatalogIndex(analysisCatalog);
  for (const question of bank) {
    validateQuestionAnalysisRefs(question, analysisIndex);
  }
  const evidenceAnswers = answers.filter(isAgreeDisagreeAnswer);
  const bankById = new Map(bank.map((question) => [question.id, question]));
  const answeredIds = new Set(evidenceAnswers.map((answer) => answer.id));
  const remaining = bank.filter((question) => question.status === "queued" && !answeredIds.has(question.id));
  const axisSummaries = summarizeAnswersByAnalysisAxis({ answers: evidenceAnswers, bankById, analysisIndex });
  const strongTrends = axisSummaries.filter((summary) => summary.direction !== "mixed" && summary.direction !== "neutral");
  const unstableAxes = axisSummaries.filter((summary) => summary.n0 > 0 || (summary.aTotal > 0 && summary.bTotal > 0));
  const answeredAxes = new Set(axisSummaries.map((summary) => summary.analysisAxisId));
  const bankTrunkAxes = new Set(bank.filter((question) => question.coverage_role === "trunk").map((question) => question.analysis_axis_id));
  const unexploredTrunks = [...analysisIndex.activeAxesById.values()]
    .filter((axis) => !answeredAxes.has(axis.analysisAxisId))
    .map((axis) => ({
      axis: axis.analysisAxisId,
      label: axis.label,
      queued: bankTrunkAxes.has(axis.analysisAxisId),
    }));
  const noteRefsByAxis = noteRefsByAnswerAxis({ answers: evidenceAnswers, bankById, notes });
  const probes = nextProbeRows({ unstableAxes, strongTrends, unexploredTrunks });

  return `# 自己理解アセスメント状態

## 運用方針

- このファイルは回答ログ、質問バンク、既存ノート参照から機械生成する。
- 仮説は診断ではなく、次のクローズド質問で検証するための作業仮説である。
- 根拠回答IDを必ず残し、既存ノートとの一致候補または緊張候補を分けて扱う。
- リセット前の旧A/B回答は、仮説や既存ノート照合の根拠として扱わない。
- 次に検証する問いは、質問生成時の優先順位として使う。
- 手編集ではなく、生成スクリプトで更新する。

## 集計

| metric | value |
| --- | --- |
| answered_total | ${assessmentCell(evidenceAnswers.length)} |
| question_bank_total | ${assessmentCell(bank.length)} |
| unanswered_total | ${assessmentCell(remaining.length)} |
| source_updated_through | ${assessmentCell(latestAnsweredDate(evidenceAnswers))} |

## 作業仮説

| hypothesis_id | analysis_axis_id | category | label | tendency | hypothesis | 根拠回答ID |
| --- | --- | --- | --- | --- | --- | --- |
${axisSummaries.map((summary, index) => `| ${[
    `H-${String(index + 1).padStart(3, "0")}`,
    summary.analysisAxisId,
    summary.categoryLabel,
    summary.label,
    summary.direction,
    axisHypothesis(summary),
    summary.evidenceIds.join(","),
  ].map(assessmentCell).join(" | ")} |`).join("\n") || "| no_hypothesis |  |  |  |  |  |  |"}

## 既存ノートとの一致/緊張

| analysis_axis_id | relation | 根拠回答ID | note_refs | observation |
| --- | --- | --- | --- | --- |
${axisSummaries.map((summary) => `| ${[
    summary.analysisAxisId,
    noteRelation(summary, noteRefsByAxis.get(summary.analysisAxisId) || []),
    summary.evidenceIds.join(","),
    (noteRefsByAxis.get(summary.analysisAxisId) || []).join(","),
    noteRelationObservation(summary, noteRefsByAxis.get(summary.analysisAxisId) || []),
  ].map(assessmentCell).join(" | ")} |`).join("\n") || "| no_relation | 未照合 |  |  | 回答ログがないため既存ノートとの照合対象がない。 |"}

## 次に検証する問い

| priority | analysis_axis_id | next_probe | basis_answer_ids |
| --- | --- | --- | --- |
${probes.map((probe, index) => `| ${[
    index + 1,
    probe.axis,
    probe.nextProbe,
    probe.evidenceIds.join(","),
  ].map(assessmentCell).join(" | ")} |`).join("\n") || "| 1 | no_probe | 回答ログがないため、未探索の幹質問から開始する。 |  |"}

## 参照ノート

| path | status | chars |
| --- | --- | --- |
${notes.map((note) => `| ${[
    note.path,
    note.content.trim() ? "loaded" : "empty",
    note.content.length,
  ].map(assessmentCell).join(" | ")} |`).join("\n") || "| no_note | empty | 0 |"}
`;
}

function noteRefsByAnswerAxis({ answers, bankById, notes }) {
  const noteRefs = new Map();
  for (const answer of answers) {
    const question = bankById.get(answer.id);
    if (!question) {
      throw new Error(`answer references an unknown question: ${answer.id}`);
    }
    const refs = [
      answer.source_context,
      question.source_context,
    ].flatMap(splitSourceContext)
      .map((ref) => displayNoteRef(ref, notes))
      .filter(Boolean);
    if (!refs.length) {
      continue;
    }
    const current = noteRefs.get(question.analysis_axis_id) || [];
    for (const ref of refs) {
      if (!current.includes(ref)) {
        current.push(ref);
      }
    }
    noteRefs.set(question.analysis_axis_id, current);
  }
  return noteRefs;
}

function splitSourceContext(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function displayNoteRef(ref, notes) {
  const exact = notes.find((note) => note.path === ref);
  const matched = exact || notes.find((note) => note.path.endsWith(`/${ref}`));
  const normalized = matched ? matched.path : ref;
  return normalized.split("/").pop();
}

function noteRelation(summary, refs) {
  if (!refs.length) {
    return "未照合";
  }
  if (summary.scaleMode === "legacy" || summary.scaleMode === "mixed_scale") {
    return "旧尺度要再検証";
  }
  if (summary.direction === "neutral" || summary.direction === "mixed" || summary.n0 > 0) {
    return "緊張候補";
  }
  return "一致候補";
}

function noteRelationObservation(summary, refs) {
  if (!refs.length) {
    return "参照元ノートが記録されていないため照合を保留する。";
  }
  if (summary.scaleMode === "legacy" || summary.scaleMode === "mixed_scale") {
    return "移行前尺度が含まれるため、賛否尺度の追加質問で確認する。";
  }
  if (summary.direction === "neutral" || summary.direction === "mixed" || summary.n0 > 0) {
    return "参照ノート由来の軸で回答が中立または分岐しており、場面条件を分けて確認する。";
  }
  return "参照ノート由来の軸で回答方向が一貫しており、より厳しい条件で確認する。";
}

function axisHypothesis(summary) {
  if (summary.scaleMode === "legacy" || summary.scaleMode === "mixed_scale") {
    return "移行前尺度が含まれるため、賛否尺度で同じ軸を再検証する。";
  }
  if (summary.direction.endsWith("寄り")) {
    return `${summary.label}では「${summary.semanticDirection}」に寄っている。`;
  }
  if (summary.direction === "neutral") {
    return `${summary.label}では、場面条件によって判断を保留しやすい。`;
  }
  return `${summary.label}では、条件によって両側の判断が分かれる。`;
}

function nextProbeRows({ unstableAxes, strongTrends, unexploredTrunks }) {
  const rows = [];
  for (const summary of unstableAxes) {
    rows.push({
      axis: summary.axis,
      nextProbe: summary.n0 > 0
        ? "N0 が出たため、場面条件を分けても同じ判断になるかを検証する。"
        : "分析軸の両側回答があるため、分岐条件を検証する。",
      evidenceIds: summary.evidenceIds,
    });
  }
  for (const summary of strongTrends) {
    rows.push({
      axis: summary.analysisAxisId,
      nextProbe: `${summary.direction}の傾向が出ているため、反対側にも合理性がある条件で傾向が保たれるかを検証する。`,
      evidenceIds: summary.evidenceIds,
    });
  }
  for (const item of unexploredTrunks) {
    rows.push({
      axis: item.axis,
      nextProbe: item.queued
        ? `${item.label}の幹質問が未回答のため、現在のキューで回答を得る。`
        : `${item.label}の幹質問がないため、新しい幹質問を追加する。`,
      evidenceIds: [],
    });
  }
  return rows.slice(0, 8);
}

function summarizeAnswersByAnalysisAxis({ answers, bankById, analysisIndex }) {
  const summaries = new Map();
  for (const answer of answers) {
    const question = bankById.get(answer.id);
    if (!question) {
      throw new Error(`answer references an unknown question: ${answer.id}`);
    }
    const axis = validateQuestionAnalysisRefs(question, analysisIndex);
    const selectedPoleId = selectedPoleIdForAnswer(answer, question);
    const selectedPoleLabel = selectedPoleId ? axis.polesById.get(selectedPoleId).label : "保留/条件依存";
    const semanticScore = semanticScoreForPole(answer.answer, selectedPoleId, axis);
    const summary = summaries.get(axis.analysisAxisId) || {
      axis: axis.analysisAxisId,
      analysisAxisId: axis.analysisAxisId,
      categoryId: axis.categoryId,
      categoryLabel: axis.categoryLabel,
      label: axis.label,
      poleAId: axis.poleAId,
      poleALabel: axis.poleALabel,
      poleBId: axis.poleBId,
      poleBLabel: axis.poleBLabel,
      A2: 0,
      A1: 0,
      N0: 0,
      B1: 0,
      B2: 0,
      total: 0,
      aTotal: 0,
      bTotal: 0,
      n0: 0,
      direction: "neutral",
      semanticDirection: "保留/条件依存",
      poleCounts: {},
      scaleMode: "",
      evidenceIds: [],
    };
    if (!Object.prototype.hasOwnProperty.call(summary, answer.answer)) {
      throw new Error(`answer is invalid in log: ${answer.answer}`);
    }
    summary[answer.answer] += 1;
    summary.total += 1;
    if (semanticScore > 0) {
      summary.aTotal += 1;
    } else if (semanticScore < 0) {
      summary.bTotal += 1;
    }
    summary.n0 = summary.N0;
    summary.scaleMode = mergeScaleMode(summary.scaleMode, answer);
    if (selectedPoleId) {
      incrementCount(summary.poleCounts, selectedPoleLabel);
    }
    summary.semanticDirection = semanticDirection(summary);
    summary.direction = analysisDirection(summary);
    summary.evidenceIds.push(answer.id);
    summaries.set(axis.analysisAxisId, summary);
  }
  return [...summaries.values()].sort((left, right) => left.analysisAxisId.localeCompare(right.analysisAxisId));
}

function selectedPoleIdForAnswer(answer, question) {
  if (answer.answer === "A2" || answer.answer === "A1") {
    return question.agree_pole_id;
  }
  if (answer.answer === "B1" || answer.answer === "B2") {
    return question.disagree_pole_id;
  }
  if (answer.answer === "N0") {
    return "";
  }
  throw new Error(`answer is invalid in log: ${answer.answer}`);
}

function semanticScoreForPole(answer, selectedPoleId, axis) {
  if (answer === "N0") {
    return 0;
  }
  if (selectedPoleId === axis.poleAId) {
    return 1;
  }
  if (selectedPoleId === axis.poleBId) {
    return -1;
  }
  throw new Error("answer references an unknown analysis pole");
}

function semanticDirection(summary) {
  if (summary.aTotal > 0 && summary.bTotal > 0) {
    return "条件で変わる";
  }
  if (summary.n0 > 0 && summary.n0 >= summary.aTotal && summary.n0 >= summary.bTotal) {
    return "保留/条件依存";
  }
  return Object.entries(summary.poleCounts)
    .sort((left, right) => {
      const countDiff = right[1] - left[1];
      return countDiff !== 0 ? countDiff : left[0].localeCompare(right[0]);
    })
    .map(([label]) => label)[0] || "保留/条件依存";
}

function analysisDirection(summary) {
  if (summary.aTotal > 0 && summary.bTotal > 0) {
    return "mixed";
  }
  if (summary.n0 > 0 && summary.n0 >= summary.aTotal && summary.n0 >= summary.bTotal) {
    return "neutral";
  }
  if (summary.aTotal > summary.bTotal) {
    return `${summary.poleALabel}寄り`;
  }
  if (summary.bTotal > summary.aTotal) {
    return `${summary.poleBLabel}寄り`;
  }
  return "mixed";
}

function isAgreeDisagreeAnswer(answer) {
  return answer.pole_a === "賛成" && answer.pole_b === "反対";
}

function mergeScaleMode(current, answer) {
  const next = answer.pole_a === "賛成" && answer.pole_b === "反対" ? "agree_disagree" : "legacy";
  if (!current) {
    return next;
  }
  return current === next ? current : "mixed_scale";
}

function unstableSignal(summary) {
  if (summary.n0 > 0) {
    return "N0あり";
  }
  if (summary.scaleMode === "agree_disagree") {
    return "分析軸の両側回答あり";
  }
  if (summary.scaleMode === "legacy") {
    return "旧A/B両側回答あり";
  }
  return "尺度混在の両側回答あり";
}

function poleCountSummary(summary) {
  return Object.entries(summary.poleCounts)
    .sort((left, right) => {
      const countDiff = right[1] - left[1];
      return countDiff !== 0 ? countDiff : left[0].localeCompare(right[0]);
    })
    .map(([label, count]) => `${label}:${count}`)
    .join(",");
}

function splitCatalogList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function incrementCount(counts, key) {
  counts[key] = (counts[key] || 0) + 1;
}

function latestAnsweredDate(answers) {
  return answers
    .map((answer) => answer.asked_at)
    .filter(Boolean)
    .sort()
    .at(-1) || "";
}

function profileCell(value) {
  return assertTableCell(value);
}

function assessmentCell(value) {
  return assertTableCell(value);
}

export function extractJson(output) {
  const trimmed = output.trim();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    return trimmed;
  }
  throw new Error("codex output must be a JSON array only");
}

function assertTableCell(value, field = "value") {
  const text = String(value ?? "").trim();
  if (text.includes("|") || text.includes("\n") || text.includes("\r")) {
    throw new Error(`${field} contains a table-breaking character`);
  }
  return text;
}

function assertNonEmptyTableCell(value, field = "value") {
  const text = assertTableCell(value, field);
  if (!text) {
    throw new Error(`${field} is required`);
  }
  return text;
}

function assertCatalogCell(value, field) {
  const text = assertTableCell(value, field);
  if (!text) {
    throw new Error(`${field} is required`);
  }
  return text;
}

function assertCatalogStatus(value) {
  const status = assertCatalogCell(value, "catalog status");
  if (status !== "active" && status !== "proposed" && status !== "retired") {
    throw new Error("catalog status is invalid");
  }
  return status;
}

function assertAgreeDisagreeQuestionText(value) {
  const text = String(value);
  const bannedPatterns = [
    /どちらですか/u,
    /どちらに近い/u,
    /A\/B/u,
    /A側/u,
    /B側/u,
    /(^|[\s　])A:/u,
    /(^|[\s　])B:/u,
  ];
  if (bannedPatterns.some((pattern) => pattern.test(text))) {
    throw new Error("question_text must be a single agree/disagree statement");
  }
}

function assertNonOneSidedQuestionText(value) {
  const text = String(value);
  const oneSidedPatterns = [
    /外せない[。.!！]?$/u,
    /必要である[。.!！]?$/u,
    /大事である[。.!！]?$/u,
    /とても重要[^。.!！]*である[。.!！]?$/u,
  ];
  if (oneSidedPatterns.some((pattern) => pattern.test(text))) {
    throw new Error("question_text must not be one-sided");
  }
}

function assertMeaningLabel(value, field) {
  const text = assertNonEmptyTableCell(value, field);
  const bannedPatterns = [
    /^賛成$/u,
    /^反対$/u,
    /^中立$/u,
    /^A側$/u,
    /^B側$/u,
    /^どちらでもない$/u,
    /^保留$/u,
    /^agree$/iu,
    /^disagree$/iu,
  ];
  if (bannedPatterns.some((pattern) => pattern.test(text))) {
    throw new Error(`${field} must describe a semantic value`);
  }
  return text;
}

export function tableSafeMessage(value) {
  const text = String(value ?? "")
    .replaceAll("|", "/")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, 500) : "unknown error";
}

function readVaultFile(path, fallback) {
  const fullPath = join(VAULT_DIR, path);
  return existsSync(fullPath) ? readFileSync(fullPath, "utf8") : fallback;
}

function writeVaultFile(path, content) {
  writeFileSync(join(VAULT_DIR, path), content, "utf8");
}

function run(command, args) {
  execFileSync(command, args, { stdio: "inherit" });
}

function capture(command, args) {
  return execFileSync(command, args, { encoding: "utf8" });
}

function tokyoDate(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function tokyoDateCompact(date) {
  return tokyoDate(date).replaceAll("-", "");
}

function publicErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(publicErrorMessage(error));
    process.exitCode = 1;
  });
}
