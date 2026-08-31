import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assignQuestionIds,
  buildAnalysisCatalogIndex,
  buildCodexPrompt,
  buildTraitCatalogIndex,
  codexCommandCandidates,
  codexExecArgs,
  extractJson,
  generationRequest,
  missingCodexExecFeatures,
  parseAnalysisCatalog,
  parseCodexExecTimeoutMs,
  parsePorcelainPaths,
  parsePorcelainPath,
  parseTraitCatalog,
  renderSelfUnderstandingAssessmentState,
  renderSelfUnderstandingProfile,
  resolveCodexExec,
  runGenerator,
  tableSafeMessage,
  validateGeneratedQuestions,
} from "../scripts/career-vault-question-generator.mjs";
import {
  appendSelfUnderstandingAnswer,
  buildCapturePath,
  createHandler,
  fetchUrlTitleFromUrl,
  normalizeCapturePayload,
  normalizeSelfUnderstandingAnswerPayload,
  resolveCaptureSource,
  verifyCloudflareAccessJwt,
  writeCaptureToGitHub,
} from "../src/index.js";
import { STUDY_DECKS, validateStudyDecks } from "../src/decks/index.js";

const BASE_ENV = {
  ALLOWED_ORIGIN: "https://capture.sota411.me",
  GITHUB_OWNER: "sota411",
  GITHUB_REPO: "vault",
  GITHUB_BRANCH: "main",
  GITHUB_AUTHOR_NAME: "sota411 capture",
  GITHUB_AUTHOR_EMAIL: "capture@sota411.me",
  ROUTE_CONTEXT_SECRET: "test-route-context-secret",
};

const ACCESS_ENV = {
  ...BASE_ENV,
  TEAM_DOMAIN: "https://sota411.cloudflareaccess.com",
  POLICY_AUD: "policy-aud",
  ALLOWED_EMAIL: "sota411@example.com",
};

afterEach(() => {
  vi.restoreAllMocks();
});

function extractHeaderBlock(html, marker) {
  const start = html.indexOf(marker);
  if (start === -1) {
    throw new Error(`Missing header marker: ${marker}`);
  }

  const end = html.indexOf("</header>", start);
  if (end === -1) {
    throw new Error(`Missing closing header for marker: ${marker}`);
  }

  return html.slice(start, end);
}

function extractCssBlock(css, selector, occurrence = 0) {
  const selectorPattern = selector
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const pattern = new RegExp(`${selectorPattern}\\s*\\{`, "g");
  let start = -1;
  for (let index = 0; index <= occurrence; index += 1) {
    const match = pattern.exec(css);
    if (!match) {
      throw new Error(`Missing CSS selector: ${selector}`);
    }
    start = match.index;
  }
  const end = css.indexOf("\n}", start);
  if (end === -1) {
    throw new Error(`Missing CSS block close: ${selector}`);
  }
  return css.slice(start, end + 2);
}

function createFakeElement(tagName) {
  const listeners = new Map();
  return {
    tagName,
    attributes: {},
    children: [],
    className: "",
    dataset: {},
    hidden: false,
    innerHTML: "",
    style: {},
    textContent: "",
    append(...children) {
      this.children.push(...children);
      this.innerHTML += children.map(serializeFakeNode).join("");
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    addEventListener(type, listener) {
      const current = listeners.get(type) || [];
      current.push(listener);
      listeners.set(type, current);
    },
    click() {
      const event = { currentTarget: this, target: this, preventDefault() {} };
      return Promise.all((listeners.get("click") || []).map((listener) => listener(event)));
    },
  };
}

function serializeFakeNode(node) {
  if (typeof node === "string") {
    return node;
  }
  const attrs = Object.entries(node.attributes || {})
    .map(([key, value]) => ` ${key}="${value}"`)
    .join("");
  const classAttr = node.className ? ` class="${node.className}"` : "";
  const body = node.innerHTML || node.textContent || node.children.map(serializeFakeNode).join("");
  return `<${node.tagName}${classAttr}${attrs}>${body}</${node.tagName}>`;
}

function createFakeDocument(ids) {
  const elements = new Map(ids.map((id) => [id, createFakeElement("div")]));
  return {
    getElementById(id) {
      if (!elements.has(id)) {
        throw new Error(`Missing fake DOM element: ${id}`);
      }
      return elements.get(id);
    },
    createElement(tagName) {
      return createFakeElement(tagName);
    },
    createElementNS(_namespace, tagName) {
      return createFakeElement(tagName);
    },
  };
}

async function runAnswersScript(script, insights) {
  const document = createFakeDocument([
    "answers-app",
    "answer-status",
    "answered-metric",
    "coverage-metric",
    "conditional-metric",
    "summary-signal-list",
    "trait-radar",
    "trait-list",
    "cluster-list",
    "answer-donut",
    "answer-legend",
    "answer-log-list",
    "insight-list",
    "answers-updated-at",
  ]);
  const fetch = vi.fn(async () => ({
    ok: true,
    json: async () => insights,
  }));
  const execute = new Function("document", "fetch", script);
  execute(document, fetch);
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
  return { document, fetch };
}

function runAndroidCaptureBroker(script, fetch, postMessage = vi.fn()) {
  const ids = [
    "capture-form",
    "status",
    "submit",
    "clear-text",
    "title",
    "url",
    "text",
    "metadata-panel",
    "route-nonce",
    "target-label",
    "text-count",
    "url-preview",
    "preview-title",
    "preview-host",
  ];
  const elements = new Map(ids.map((id) => [id, createFakeElement("div")]));
  elements.get("capture-form").dataset.androidEmbed = "true";
  elements.get("route-nonce").value = "server-route-nonce";
  elements.get("title").value = "";
  elements.get("url").value = "";
  elements.get("text").value = "";
  elements.get("text").focus = vi.fn();
  const targetInputs = ["auto", "journal", "knowledge"].map((value, index) => ({
    ...createFakeElement("input"),
    checked: index === 0,
    value,
  }));
  const workspace = createFakeElement("main");
  const document = {
    getElementById(id) {
      return elements.get(id) || null;
    },
    querySelector(selector) {
      return selector === ".workspace" ? workspace : null;
    },
    querySelectorAll(selector) {
      return selector === 'input[name="target_mode"]' ? targetInputs : [];
    },
  };
  const CaptureAndroid = { postMessage, onmessage: null };
  const window = {
    CaptureAndroid,
    addEventListener: vi.fn(),
    clearTimeout: vi.fn(),
    location: { reload: vi.fn(), search: "?embed=1" },
    matchMedia: vi.fn(() => ({ matches: false })),
    navigator: {},
    setTimeout: vi.fn((callback) => {
      callback();
      return 1;
    }),
  };
  const execute = new Function("document", "fetch", "indexedDB", "navigator", "window", script);
  execute(document, fetch, {}, {}, window);
  return { CaptureAndroid, document, window };
}

function createFakeIndexedDb() {
  const stores = new Map();
  const db = {
    objectStoreNames: {
      contains(name) {
        return stores.has(name);
      },
    },
    createObjectStore(name, options = {}) {
      const store = {
        keyPath: options.keyPath || null,
        autoIncrement: Boolean(options.autoIncrement),
        nextKey: 1,
        records: options.keyPath ? new Map() : [],
      };
      stores.set(name, store);
      return {
        createIndex() {},
      };
    },
    transaction(names) {
      const tx = {
        objectStore(name) {
          const store = stores.get(name);
          if (!store) {
            throw new Error(`Missing fake object store: ${name}`);
          }
          return {
            getAll() {
              const request = {};
              queueMicrotask(() => {
                request.result = store.keyPath ? Array.from(store.records.values()) : store.records.slice();
                request.onsuccess?.();
              });
              return request;
            },
            put(record) {
              if (!store.keyPath) {
                throw new Error(`Fake object store ${name} does not support put without keyPath`);
              }
              store.records.set(record[store.keyPath], { ...record });
            },
            add(record) {
              if (store.keyPath) {
                store.records.set(record[store.keyPath], { ...record });
                return;
              }
              store.records.push({ ...record, __key: store.nextKey });
              store.nextKey += 1;
            },
          };
        },
      };
      queueMicrotask(() => tx.oncomplete?.());
      return tx;
    },
    close() {},
  };
  return {
    open() {
      const request = {};
      queueMicrotask(() => {
        request.result = db;
        request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
    dumpStore(name) {
      const store = stores.get(name);
      if (!store) {
        return [];
      }
      return store.keyPath ? Array.from(store.records.values()) : store.records.slice();
    },
  };
}

async function runStudyScript(script, decks, options = {}) {
  const document = createFakeDocument([
    "study-app",
    "study-deck-view",
    "study-deck-count",
    "study-deck-list",
    "study-session-view",
    "study-session-title",
    "study-progress-label",
    "study-progress-fill",
    "study-lesson-panel",
    "study-card-front",
    "study-answer-panel",
    "study-card-back",
    "study-example-panel",
    "study-card-example-code",
    "study-example-output-block",
    "study-card-example-output",
    "study-card-tags",
    "study-choice-panel",
    "study-question-type",
    "study-question",
    "study-question-code-block",
    "study-question-code",
    "study-research-panel",
    "study-research-title",
    "study-research-list",
    "study-choice-list",
    "study-result-panel",
    "study-result-title",
    "study-result-detail",
    "study-answer-docs-panel",
    "study-answer-docs-list",
    "study-next-card",
    "study-repeat-card",
    "study-summary",
    "study-summary-list",
    "study-summary-back",
    "study-back-to-decks",
    "study-status",
  ]);
  const fetch = vi.fn(async (path) => ({
    ok: true,
    json: async () => {
      if (path !== "/assets/study-decks.json") {
        throw new Error(`Unexpected fetch path: ${path}`);
      }
      return { decks };
    },
  }));
  const indexedDB = createFakeIndexedDb();
  const navigator = {
    serviceWorker: {
      register: options.rejectServiceWorker
        ? vi.fn(async () => { throw new Error("register failed"); })
        : vi.fn(async () => ({ active: true })),
    },
  };
  const window = { scrollTo: vi.fn() };
  const execute = new Function("document", "fetch", "indexedDB", "navigator", "window", script);
  const randomSpy = "randomValue" in options ? vi.spyOn(Math, "random").mockReturnValue(options.randomValue) : null;
  try {
    execute(document, fetch, indexedDB, navigator, window);
    for (let index = 0; index < 12; index += 1) {
      await Promise.resolve();
    }
  } finally {
    randomSpy?.mockRestore();
  }
  return { document, fetch, indexedDB, navigator, window };
}

function studyQuestion(id, overrides = {}) {
  const type = overrides.type || "choose-api";
  const question = {
    id,
    type,
    prompt: overrides.prompt || "目的に合うものを選んでください。",
    explanation: overrides.explanation || "正しい説明です。",
    choices: overrides.choices || [
      { id: "correct", text: "Correct", correct: true },
      { id: "wrong-a", text: "Wrong A", correct: false },
      { id: "wrong-b", text: "Wrong B", correct: false },
      { id: "wrong-c", text: "Wrong C", correct: false },
    ],
  };
  if ("code" in overrides) {
    question.code = overrides.code;
  }
  return question;
}

function studyDocs(label, url) {
  return [{ label, url, source: "MDN" }];
}

function sampleStudyDeck() {
  return {
    id: "sample",
    title: "Sample Deck",
    description: "Sample questions",
    version: 2,
    cards: [
      {
        id: "one",
        front: "Array.prototype.map",
        back: "配列の各要素を変換し、同じ長さの新しい配列を返す。",
        example: "[1].map((n) => n + 1) // [2]",
        docs: studyDocs("Array.prototype.map()", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map"),
        tags: ["array"],
        questions: [
          studyQuestion("one-output", {
            type: "code-output",
            prompt: "このコードの出力はどれ？",
            code: "[1].map((n) => n + 1)",
            explanation: "1 に 1 を足した値を配列に入れて返します。",
            choices: [
              { id: "one-output", text: "[2]", correct: true, cardId: "one" },
              { id: "two-output", text: "2", correct: false, cardId: "two" },
              { id: "three-output", text: "[1]", correct: false, cardId: "three" },
              { id: "four-output", text: "undefined", correct: false, cardId: "four" },
            ],
          }),
          studyQuestion("one-use", {
            prompt: "配列の件数は変えず、各要素を別の値に変換したい。どれを使う？",
            explanation: "map は同じ長さの新しい配列を返します。",
            choices: [
              { id: "one", text: "Array.prototype.map", correct: true, cardId: "one" },
              { id: "two", text: "Array.prototype.filter", correct: false, cardId: "two" },
              { id: "three", text: "Array.prototype.reduce", correct: false, cardId: "three" },
              { id: "four", text: "Array.prototype.find", correct: false, cardId: "four" },
            ],
          }),
        ],
      },
      {
        id: "two",
        front: "Array.prototype.filter",
        back: "条件を満たす要素だけを残した新しい配列を返す。",
        docs: studyDocs("Array.prototype.filter()", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/filter"),
        tags: ["array"],
        questions: [
          studyQuestion("two-use", {
            prompt: "条件に合う要素だけを残したい。どれを使う？",
            choices: [
              { id: "two", text: "Array.prototype.filter", correct: true, cardId: "two" },
              { id: "one", text: "Array.prototype.map", correct: false, cardId: "one" },
              { id: "three", text: "Array.prototype.reduce", correct: false, cardId: "three" },
              { id: "four", text: "Array.prototype.find", correct: false, cardId: "four" },
            ],
          }),
        ],
      },
      {
        id: "three",
        front: "Array.prototype.reduce",
        back: "配列を 1 つの値へ畳み込む。",
        docs: studyDocs("Array.prototype.reduce()", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce"),
        tags: ["array"],
        questions: [
          studyQuestion("three-use", {
            prompt: "合計のような単一の結果を作りたい。どれを使う？",
            choices: [
              { id: "three", text: "Array.prototype.reduce", correct: true, cardId: "three" },
              { id: "one", text: "Array.prototype.map", correct: false, cardId: "one" },
              { id: "two", text: "Array.prototype.filter", correct: false, cardId: "two" },
              { id: "four", text: "Array.prototype.find", correct: false, cardId: "four" },
            ],
          }),
        ],
      },
      {
        id: "four",
        front: "Array.prototype.find",
        back: "条件を満たす最初の要素を返す。",
        docs: studyDocs("Array.prototype.find()", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/find"),
        tags: ["array"],
        questions: [
          studyQuestion("four-use", {
            prompt: "条件に合う最初の要素そのものがほしい。どれを使う？",
            choices: [
              { id: "four", text: "Array.prototype.find", correct: true, cardId: "four" },
              { id: "one", text: "Array.prototype.map", correct: false, cardId: "one" },
              { id: "two", text: "Array.prototype.filter", correct: false, cardId: "two" },
              { id: "three", text: "Array.prototype.reduce", correct: false, cardId: "three" },
            ],
          }),
        ],
      },
    ],
  };
}

function legacyCachedStudyDeck() {
  const deck = JSON.parse(JSON.stringify(sampleStudyDeck()));
  for (const card of deck.cards) {
    delete card.docs;
    for (const question of card.questions) {
      for (const choice of question.choices) {
        delete choice.cardId;
      }
    }
  }
  return deck;
}

async function answerCurrentStudyQuestion(result) {
  const correctChoice = result.document.getElementById("study-choice-list").children.find((child) => child.dataset.correct === "true");
  await correctChoice.click();
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
  await result.document.getElementById("study-next-card").click();
}

async function accessToken({
  aud = ACCESS_ENV.POLICY_AUD,
  email = ACCESS_ENV.ALLOWED_EMAIL,
  issuer = ACCESS_ENV.TEAM_DOMAIN,
  kid = "test-key",
} = {}) {
  const { privateKey, publicKey } = await generateKeyPair("RS256", { extractable: true });
  const publicJwk = await exportJWK(publicKey);
  const token = await new SignJWT({ email })
    .setProtectedHeader({ alg: "RS256", kid })
    .setIssuer(issuer)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(privateKey);

  return {
    token,
    jwks: {
      keys: [{ ...publicJwk, kid, alg: "RS256", use: "sig" }],
    },
  };
}

function jsonRequest(path, body, headers = {}) {
  return new Request(`https://capture.sota411.me${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Origin": "https://capture.sota411.me",
      "X-Capture-Request": "1",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function shareRequest(body) {
  return new Request("https://capture.sota411.me/share", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Origin": "https://capture.sota411.me",
    },
    body: new URLSearchParams(body).toString(),
  });
}

function cookieValue(response, name = "capture_route_context") {
  const header = response.headers.get("set-cookie") || "";
  const match = header.match(new RegExp(`${name}=([^;]*)`));
  return match ? match[1] : "";
}

function nonceFromHtml(html) {
  const match = html.match(/name="route_nonce" value="([^"]+)"/);
  return match ? match[1] : "";
}

const QUESTION_BANK_PATH = "02_work/vault_ops/自己理解質問バンク.md";
const ANALYSIS_AXIS_CATALOG_PATH = "02_work/vault_ops/自己理解分析軸カタログ.md";
const TRAIT_CATALOG_PATH = "02_work/vault_ops/自己理解特性カタログ.md";
const QUESTION_LOG_PATH = "00_self/identity/自己理解質問ログ.md";
const ASSESSMENT_STATE_PATH = "00_self/identity/自己理解アセスメント状態.md";
const GENERATION_JOBS_PATH = "02_work/vault_ops/自己理解質問生成ジョブ.md";
const NOTIFICATION_SUBSCRIPTIONS_PATH = "02_work/vault_ops/自己理解通知購読.md";

const ANALYSIS_CATALOG_MARKDOWN = `# 自己理解分析軸カタログ

## カテゴリ

| category_id | status | label | description |
| --- | --- | --- | --- |
| decision | active | 意思決定 | 不確実な状況で判断を進める基準 |
| growth | active | 成長 | 成長しやすい環境や学習条件 |
| values | active | 価値観 | 価値提供や満足の方向 |
| career | active | キャリア | 選択肢の広げ方や深め方 |

## 分析軸

| analysis_axis_id | status | category_id | label | pole_a_id | pole_a_label | pole_b_id | pole_b_label | description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| decision_basis | active | decision | 事実を集めてから進むか、仮説を置いて進むか | evidence_first | 事実を集めてから進む | hypothesis_first | 仮説を置いて進む | 判断材料と仮説形成の優先を測る |
| growth_condition | active | growth | 自分で試す方が伸びるか、強く問われる方が伸びるか | self_directed_trial | 自分で試す方が伸びる | dense_feedback | 強く問われる方が伸びる | 成長環境への期待を測る |
| impact_target | active | values | 広く影響する課題を選ぶか、深く理解できる相手を選ぶか | broad_impact | 広く影響する課題を選ぶ | close_depth | 深く理解できる相手を選ぶ | 価値提供先の優先を測る |
| career_breadth | active | career | 選択肢を広げるか、強い傾向を深掘りするか | breadth_first | 選択肢を広げる | depth_first | 強い傾向を深掘りする | 自己理解探索の広げ方を測る |

## タグ

| tag_id | status | label | description |
| --- | --- | --- | --- |
| decision | active | 意思決定 | 判断に関する質問 |
| growth | active | 成長 | 成長環境に関する質問 |
| impact | active | 影響範囲 | 価値提供先に関する質問 |
| exploration | active | 探索 | 自己理解探索に関する質問 |
| value_delivery | active | 価値提供 | 価値提供に関する質問 |
`;
const TEST_ANALYSIS_CATALOG = parseAnalysisCatalog(ANALYSIS_CATALOG_MARKDOWN);
const TEST_ANALYSIS_INDEX = buildAnalysisCatalogIndex(TEST_ANALYSIS_CATALOG);

const TRAIT_CATALOG_MARKDOWN = `# 自己理解特性カタログ

## Traits

| trait_axis_id | status | model_sources | label | pole_a_id | pole_a_label | pole_b_id | pole_b_label | min_items | target_items | description |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| conscientiousness | active | Big Five / HEXACO | 勤勉性・計画性 | structured_persistent | 計画的に詰めてやり切る | adaptive_flexible | 動きながら柔軟に整える | 2 | 4 | 目標、品質、期限、責任に対する進め方を見る |
| openness | active | Big Five / HEXACO | 開放性 | curious_exploratory | 新しい可能性を広く探る | practical_focused | 実用に絞って深く進める | 2 | 4 | 未知のテーマや探索に対する反応を見る |
| extraversion | active | Big Five / HEXACO | 外向性 | outward_energy | 外に出して周囲と動く | reserved_independent | 内側で整えてから動く | 2 | 4 | 思考を外に出す速度を見る |
| agreeableness | active | Big Five / HEXACO | 協調性 | patient_cooperative | 関係性を保ちながら合わせる | direct_challenging | 違和感を率直に出す | 2 | 4 | 受容と主張の出し方を見る |

## Sources

| source_id | status | label | note |
| --- | --- | --- | --- |
| career_context | active | キャリア文脈化 | 仕事、学習、就活、対人場面の具体的な判断に落とし込む |
| big_five | active | Big Five 参考 | 性格特性の抽象軸として参考にする |
`;
const TEST_TRAIT_CATALOG = parseTraitCatalog(TRAIT_CATALOG_MARKDOWN);
const TEST_TRAIT_INDEX = buildTraitCatalogIndex(TEST_TRAIT_CATALOG);

const QUESTION_BANK_MARKDOWN = `# 自己理解質問バンク

## 未回答キュー

| id | status | domain | theme | coverage_role | parent_id | axis | analysis_axis_id | agree_pole_id | disagree_pole_id | tags | trait_axis_id | agree_trait_pole_id | disagree_trait_pole_id | trait_source | question_text | pole_a | pole_b | agree_meaning | disagree_meaning | question_intent | source_context | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | queued | personality_values | 意思決定 | trunk |  | uncertainty_basis | decision_basis | evidence_first | hypothesis_first | decision | conscientiousness | structured_persistent | adaptive_flexible | career_context,big_five | 不確実な場面では、まずログや実行結果を見て判断材料を増やしたい。 | 賛成 | 反対 | 事実を集めてから進む | 仮説を置いて進む | 事実ベースの価値観が、直感的な仮説形成とどう並ぶかを見る | 価値観_面接軸.md | 2026-06-24 |
| SQ-20260624-002 | queued | personality_values | 成長環境 | trunk |  | growth_environment | growth_condition | dense_feedback | self_directed_trial | growth | conscientiousness | structured_persistent | adaptive_flexible | career_context | 成長できる環境として、強い人から深く問われ、判断の甘さをその場で見つけられる環境に惹かれる。 | 賛成 | 反対 | 強く問われる方が伸びる | 自分で試す方が伸びる | 成長環境への期待を見る | 企業選びの軸.md | 2026-06-24 |
`;

const GENERATED_QUESTION = {
  domain: "personality_values",
  theme: "探索範囲",
  coverage_role: "branch",
  parent_id: "SQ-20260624-001",
  axis: "scope_balance",
  analysis_axis_id: "career_breadth",
  agree_pole_id: "breadth_first",
  disagree_pole_id: "depth_first",
  tags: "exploration",
  trait_axis_id: "openness",
  agree_trait_pole_id: "curious_exploratory",
  disagree_trait_pole_id: "practical_focused",
  trait_source: "career_context",
  question_text: "自己理解を進める時は、既存の強い傾向を深掘りするよりも、未探索の幹を増やしたい。",
  pole_a: "賛成",
  pole_b: "反対",
  agree_meaning: "選択肢を広げる",
  disagree_meaning: "強い傾向を深掘りする",
  question_intent: "深掘りと探索拡張の優先順位を見る",
  source_context: "自己理解質問ログ運用_要件定義.md",
};

const JOURNAL_CAPTURE_PATH = "03_journal/inbox/2026/06/2026-06-25_メモ_判断材料_e62ffc.md";
const KNOWLEDGE_CAPTURE_PATH = "04_knowledge/inbox/2026/06/2026-06-23_記事_Qiita_3c3142.md";
const JOURNAL_CAPTURE_MARKDOWN = `---
type: capture
target: journal
status: inbox
captured_at: "2026-06-25T03:40:40.547Z"
source: "web"
title: "意思決定は感覚よりもデータを重視する"
title_short: "意思決定は感覚よりもデータを重視する"
tags:
  - capture
  - memo
---

# 意思決定は感覚よりもデータを重視する

普段の判断で、なんとなくの感覚だけで決めるよりも、事実や数字を集めてから決めたほうが納得感が高い。
`;
const KNOWLEDGE_CAPTURE_MARKDOWN = `---
type: capture
target: knowledge
status: done
captured_at: "2026-06-23T12:00:00.000Z"
source: "android"
source_url: "https://qiita.com/example/items/1"
source_host: "qiita.com"
title: "ループエンジニアリング入門"
title_short: "ループエンジニアリング入門"
tags:
  - capture
  - url
---

# ループエンジニアリング入門

https://qiita.com/example/items/1

Source: <https://qiita.com/example/items/1>
`;
const LEGACY_KNOWLEDGE_CAPTURE_PATH = "04_knowledge/inbox/2026/06/20260620-014656-redtea-on-x-legacy-capture.md";
const LEGACY_KNOWLEDGE_CAPTURE_MARKDOWN = `---
created: "2026-06-19T16:46:56.125Z"
source: "web"
title: "redtea on X: legacy capture"
url: "https://x.com/Syuiro_2/status/2067888881572397430"
status: inbox
tags:
  - capture
  - url
---

# redtea on X: legacy capture

https://x.com/Syuiro_2/status/2067888881572397430

Source: <https://x.com/Syuiro_2/status/2067888881572397430>
`;

function generatedCaptureMarkdown({
  target,
  status = "inbox",
  capturedAt,
  title,
  url = "",
}) {
  const sourceLines = url
    ? `source_url: "${url}"
source_host: "example.com"
`
    : "";
  const tag = url ? "url" : "memo";
  return `---
type: capture
target: ${target}
status: ${status}
captured_at: "${capturedAt}"
source: "test"
${sourceLines}title: "${title}"
title_short: "${title}"
tags:
  - capture
  - ${tag}
---

# ${title}

${title} の本文です。
`;
}

function generatedCapturePath({ target, index, date = "2026-06-25" }) {
  const padded = String(index).padStart(3, "0");
  const root = target === "knowledge" ? "04_knowledge/inbox" : "03_journal/inbox";
  const kind = target === "knowledge" ? "記事" : "メモ";
  return `${root}/2026/06/${date}_${kind}_generated_${padded}.md`;
}

const EXISTING_GENERATION_BANK = [
  {
    id: "SQ-20260624-001",
    status: "queued",
    domain: "personality_values",
    theme: "意思決定",
    coverage_role: "trunk",
    parent_id: "",
    axis: "uncertainty_basis",
    analysis_axis_id: "decision_basis",
    agree_pole_id: "evidence_first",
    disagree_pole_id: "hypothesis_first",
    tags: "decision",
    trait_axis_id: "conscientiousness",
    agree_trait_pole_id: "structured_persistent",
    disagree_trait_pole_id: "adaptive_flexible",
    trait_source: "career_context",
    question_text: "不確実な場面では、まずログや実行結果を見て判断材料を増やしたい。",
    pole_a: "賛成",
    pole_b: "反対",
    agree_meaning: "事実を集めてから進む",
    disagree_meaning: "仮説を置いて進む",
    question_intent: "事実ベースの価値観が、直感的な仮説形成とどう並ぶかを見る",
    source_context: "価値観_面接軸.md",
    created_at: "2026-06-24",
  },
];

function vaultStore(initialFiles = {}) {
  const files = new Map(Object.entries({
    [TRAIT_CATALOG_PATH]: { sha: "trait-catalog-sha", content: TRAIT_CATALOG_MARKDOWN },
    ...initialFiles,
  }));
  return {
    listVaultFiles: vi.fn(async ({ roots }) => [...files.keys()].filter((path) => roots.some((root) => path.startsWith(root)))),
    readVaultFile: vi.fn(async ({ path }) => {
      const file = files.get(path);
      if (!file) {
        return { exists: false, sha: "", content: "" };
      }
      return { exists: true, sha: file.sha, content: file.content };
    }),
    updateVaultFile: vi.fn(async ({ path, content }) => {
      files.set(path, { sha: "updated-sha", content });
      return "commit-sha";
    }),
    files,
  };
}

describe("normalizeCapturePayload", () => {
  it("requires an explicit target", () => {
    expect(() => normalizeCapturePayload({ text: "memo" })).toThrow("target is required");
  });

  it("accepts explicit target independent of URL presence", () => {
    expect(normalizeCapturePayload({ text: "memo https://example.com/a", target: "journal" })).toMatchObject({
      target: "journal",
      url: "https://example.com/a",
    });
    expect(normalizeCapturePayload({ text: "just memo", target: "knowledge" })).toMatchObject({
      target: "knowledge",
      url: "",
    });
  });

  it("requires text or URL content", () => {
    expect(() => normalizeCapturePayload({ text: "   ", target: "journal" })).toThrow("Text or URL is required");
    expect(() => normalizeCapturePayload({ title: "Title only", target: "knowledge" })).toThrow("Text or URL is required");
  });

  it("ignores source from the request body", () => {
    const capture = normalizeCapturePayload({
      text: "memo",
      target: "journal",
      source: "android",
    });

    expect(capture).not.toHaveProperty("source");
  });

  it("rejects unsupported URL schemes and invalid targets", () => {
    expect(() => normalizeCapturePayload({ text: "x", url: "javascript:alert(1)", target: "knowledge" })).toThrow(
      "url must use http or https",
    );
    expect(() => normalizeCapturePayload({ text: "x", target: "archive" })).toThrow("target is invalid");
  });
});

describe("normalizeSelfUnderstandingAnswerPayload", () => {
  it("accepts only a question id and the fixed five-point answer scale", () => {
    expect(normalizeSelfUnderstandingAnswerPayload({ questionId: "SQ-20260624-001", answer: "A1" })).toEqual({
      questionId: "SQ-20260624-001",
      answer: "A1",
    });
    expect(() => normalizeSelfUnderstandingAnswerPayload({ questionId: "SQ-20260624-001", answer: "A3" })).toThrow(
      "answer is invalid",
    );
    expect(() => normalizeSelfUnderstandingAnswerPayload({ answer: "A1" })).toThrow("questionId is required");
    expect(() => normalizeSelfUnderstandingAnswerPayload({
      questionId: "SQ-20260624-001",
      answer: "A1",
      reason: "because",
    })).toThrow("reason is not supported");
  });
});

describe("renderSelfUnderstandingProfile", () => {
  it("summarizes closed scale answers with question ids as evidence", () => {
    const bank = [
      {
        id: "SQ-20260624-001",
        status: "queued",
        domain: "personality_values",
        theme: "意思決定",
        coverage_role: "trunk",
        parent_id: "",
        axis: "uncertainty_basis",
        analysis_axis_id: "decision_basis",
        agree_pole_id: "evidence_first",
        disagree_pole_id: "hypothesis_first",
        tags: "decision",
        trait_axis_id: "conscientiousness",
        agree_trait_pole_id: "structured_persistent",
        disagree_trait_pole_id: "adaptive_flexible",
        trait_source: "career_context",
        question_text: "不確実な場面では、まずログや実行結果を見て判断材料を増やしたい。",
        pole_a: "賛成",
        pole_b: "反対",
        agree_meaning: "事実を集めてから進む",
        disagree_meaning: "仮説を置いて進む",
        question_intent: "事実ベースの価値観が、直感的な仮説形成とどう並ぶかを見る",
        source_context: "価値観_面接軸.md",
        created_at: "2026-06-24",
      },
      {
        id: "SQ-20260624-002",
        status: "queued",
        domain: "personality_values",
        theme: "成長環境",
        coverage_role: "trunk",
        parent_id: "",
        axis: "growth_environment",
        analysis_axis_id: "growth_condition",
        agree_pole_id: "dense_feedback",
        disagree_pole_id: "self_directed_trial",
        tags: "growth",
        trait_axis_id: "conscientiousness",
        agree_trait_pole_id: "structured_persistent",
        disagree_trait_pole_id: "adaptive_flexible",
        trait_source: "career_context",
        question_text: "成長できる環境として、強い人から深く問われ、判断の甘さをその場で見つけられる環境に惹かれる。",
        pole_a: "賛成",
        pole_b: "反対",
        agree_meaning: "強く問われる方が伸びる",
        disagree_meaning: "自分で試す方が伸びる",
        question_intent: "成長環境への期待を見る",
        source_context: "企業選びの軸.md",
        created_at: "2026-06-24",
      },
    ];
    const answers = [
      {
        id: "SQ-20260624-001",
        asked_at: "2026-06-24",
        domain: "personality_values",
        axis: "uncertainty_basis",
        pole_a: "賛成",
        pole_b: "反対",
        answer: "A2",
        question_intent: "事実ベースの価値観が、直感的な仮説形成とどう並ぶかを見る",
        source_context: "価値観_面接軸.md",
      },
    ];

    const profile = renderSelfUnderstandingProfile({ bank, answers, analysisCatalog: TEST_ANALYSIS_CATALOG, traitCatalog: TEST_TRAIT_CATALOG });

    expect(profile).toContain("# 自己理解プロフィール");
    expect(profile).toContain("選択して次へ進む回答だけを一次情報にする");
    expect(profile).toContain("| answered_total | 1 |");
    expect(profile).toContain("| decision_basis | 意思決定 | 事実を集めてから進むか、仮説を置いて進むか | 事実を集めてから進む | 仮説を置いて進む | 1 | 0 | 0 | 0 | 0 | 1 | 事実を集めてから進む:1 | SQ-20260624-001 |");
    expect(profile).toContain("## 心理特性別分布");
    expect(profile).toContain("| conscientiousness | Big Five / HEXACO | 勤勉性・計画性 | 計画的に詰めてやり切る | 動きながら柔軟に整える | 1 | 0 | 0 | 0 | 0 | 1 | 計画的に詰めてやり切る:1 | SQ-20260624-001 |");
    expect(profile).toContain("| decision_basis | 事実を集めてから進む寄り | 1 | SQ-20260624-001 |");
    expect(profile).toContain("| growth_condition | 自分で試す方が伸びるか、強く問われる方が伸びるか | queued |");
    expect(profile).not.toContain("reason");
  });

  it("does not use reset legacy bipolar answers as profile evidence", () => {
    const bank = [
      {
        id: "SQ-20260624-002",
        status: "queued",
        domain: "personality_values",
        theme: "成長環境",
        coverage_role: "trunk",
        parent_id: "",
        axis: "growth_environment",
        analysis_axis_id: "growth_condition",
        agree_pole_id: "dense_feedback",
        disagree_pole_id: "self_directed_trial",
        tags: "growth",
        trait_axis_id: "conscientiousness",
        agree_trait_pole_id: "structured_persistent",
        disagree_trait_pole_id: "adaptive_flexible",
        trait_source: "career_context",
        question_text: "成長できる環境として、強く惹かれるのはどちらですか。",
        pole_a: "強い人から深く問われ、判断の甘さをその場で見つけたい",
        pole_b: "自分で試す余白が大きく、失敗も含めて前に進めたい",
        agree_meaning: "強く問われる方が伸びる",
        disagree_meaning: "自分で試す方が伸びる",
        question_intent: "成長環境への期待を見る",
        source_context: "企業選びの軸.md",
        created_at: "2026-06-24",
      },
    ];
    const answers = [
      {
        id: "SQ-20260624-002",
        asked_at: "2026-06-25",
        domain: "personality_values",
        axis: "growth_environment",
        pole_a: "強い人から深く問われ、判断の甘さをその場で見つけたい",
        pole_b: "自分で試す余白が大きく、失敗も含めて前に進めたい",
        answer: "B2",
        question_intent: "成長環境への期待を見る",
        source_context: "企業選びの軸.md",
      },
    ];

    const profile = renderSelfUnderstandingProfile({ bank, answers, analysisCatalog: TEST_ANALYSIS_CATALOG, traitCatalog: TEST_TRAIT_CATALOG });

    expect(profile).toContain("リセット前の旧A/B回答は、プロフィールの根拠として扱わない。");
    expect(profile).toContain("| answered_total | 0 |");
    expect(profile).toContain("| unanswered_total | 1 |");
    expect(profile).toContain("| no_answers |  |  |  |  | 0 | 0 | 0 | 0 | 0 | 0 |  |  |");
    expect(profile).not.toContain("SQ-20260624-002");
    expect(profile).not.toContain("旧B側寄り");
    expect(profile).not.toContain("反対寄り");
  });
});

describe("renderSelfUnderstandingAssessmentState", () => {
  it("records hypotheses, evidence ids, note tension, and next probes", () => {
    const bank = [
      {
        id: "SQ-20260624-001",
        status: "queued",
        domain: "personality_values",
        theme: "意思決定",
        coverage_role: "trunk",
        parent_id: "",
        axis: "uncertainty_basis",
        analysis_axis_id: "decision_basis",
        agree_pole_id: "evidence_first",
        disagree_pole_id: "hypothesis_first",
        tags: "decision",
        trait_axis_id: "conscientiousness",
        agree_trait_pole_id: "structured_persistent",
        disagree_trait_pole_id: "adaptive_flexible",
        trait_source: "career_context",
        question_text: "不確実な場面では、まずログや実行結果を見て判断材料を増やしたい。",
        pole_a: "賛成",
        pole_b: "反対",
        agree_meaning: "事実を集めてから進む",
        disagree_meaning: "仮説を置いて進む",
        question_intent: "事実ベースの価値観が、直感的な仮説形成とどう並ぶかを見る",
        source_context: "価値観_面接軸.md",
        created_at: "2026-06-24",
      },
      {
        id: "SQ-20260624-002",
        status: "queued",
        domain: "personality_values",
        theme: "成長環境",
        coverage_role: "trunk",
        parent_id: "",
        axis: "growth_environment",
        analysis_axis_id: "growth_condition",
        agree_pole_id: "dense_feedback",
        disagree_pole_id: "self_directed_trial",
        tags: "growth",
        trait_axis_id: "conscientiousness",
        agree_trait_pole_id: "structured_persistent",
        disagree_trait_pole_id: "adaptive_flexible",
        trait_source: "career_context",
        question_text: "成長できる環境として、強い人から深く問われ、判断の甘さをその場で見つけられる環境に惹かれる。",
        pole_a: "賛成",
        pole_b: "反対",
        agree_meaning: "強く問われる方が伸びる",
        disagree_meaning: "自分で試す方が伸びる",
        question_intent: "成長環境への期待を見る",
        source_context: "企業選びの軸.md",
        created_at: "2026-06-24",
      },
    ];
    const answers = [
      {
        id: "SQ-20260624-001",
        asked_at: "2026-06-24",
        domain: "personality_values",
        axis: "uncertainty_basis",
        pole_a: "賛成",
        pole_b: "反対",
        answer: "A2",
        question_intent: "事実ベースの価値観が、直感的な仮説形成とどう並ぶかを見る",
        source_context: "価値観_面接軸.md",
      },
      {
        id: "SQ-20260624-002",
        asked_at: "2026-06-24",
        domain: "personality_values",
        axis: "growth_environment",
        pole_a: "賛成",
        pole_b: "反対",
        answer: "N0",
        question_intent: "成長環境への期待を見る",
        source_context: "企業選びの軸.md",
      },
    ];

    const state = renderSelfUnderstandingAssessmentState({
      bank,
      answers,
      analysisCatalog: TEST_ANALYSIS_CATALOG,
      traitCatalog: TEST_TRAIT_CATALOG,
      notes: [
        { path: "00_self/identity/価値観_面接軸.md", content: "事実と計測をもとに判断する。" },
        { path: "01_direction/criteria/企業選びの軸.md", content: "強い人から深く問われる環境。" },
      ],
    });

    expect(state).toContain("# 自己理解アセスメント状態");
    expect(state).toContain("## 作業仮説");
    expect(state).toContain("## 心理特性仮説");
    expect(state).toContain("## 心理特性カバレッジ");
    expect(state).toContain("## 既存ノートとの一致/緊張");
    expect(state).toContain("## 次に検証する問い");
    expect(state).toContain("根拠回答ID");
    expect(state).toContain("| H-001 | decision_basis | 意思決定 | 事実を集めてから進むか、仮説を置いて進むか | 事実を集めてから進む寄り |");
    expect(state).toContain("| T-001 | conscientiousness | Big Five / HEXACO | 勤勉性・計画性 | neutral |");
    expect(state).toContain("事実を集めてから進むか、仮説を置いて進むかでは「事実を集めてから進む」に寄っている。");
    expect(state).toContain("| decision_basis | 一致候補 | SQ-20260624-001 | 価値観_面接軸.md |");
    expect(state).toContain("| growth_condition | 緊張候補 | SQ-20260624-002 | 企業選びの軸.md |");
    expect(state).toContain("| 1 | growth_condition | N0 が出たため、場面条件を分けても同じ判断になるかを検証する。 | SQ-20260624-002 |");
  });

  it("does not use reset legacy bipolar answers as assessment evidence", () => {
    const bank = [
      {
        id: "SQ-20260624-002",
        status: "queued",
        domain: "personality_values",
        theme: "成長環境",
        coverage_role: "trunk",
        parent_id: "",
        axis: "growth_environment",
        analysis_axis_id: "growth_condition",
        agree_pole_id: "dense_feedback",
        disagree_pole_id: "self_directed_trial",
        tags: "growth",
        trait_axis_id: "conscientiousness",
        agree_trait_pole_id: "structured_persistent",
        disagree_trait_pole_id: "adaptive_flexible",
        trait_source: "career_context",
        question_text: "成長できる環境として、強く惹かれるのはどちらですか。",
        pole_a: "強い人から深く問われ、判断の甘さをその場で見つけたい",
        pole_b: "自分で試す余白が大きく、失敗も含めて前に進めたい",
        agree_meaning: "強く問われる方が伸びる",
        disagree_meaning: "自分で試す方が伸びる",
        question_intent: "成長環境への期待を見る",
        source_context: "企業選びの軸.md",
        created_at: "2026-06-24",
      },
    ];
    const answers = [
      {
        id: "SQ-20260624-002",
        asked_at: "2026-06-25",
        domain: "personality_values",
        axis: "growth_environment",
        pole_a: "強い人から深く問われ、判断の甘さをその場で見つけたい",
        pole_b: "自分で試す余白が大きく、失敗も含めて前に進めたい",
        answer: "B2",
        question_intent: "成長環境への期待を見る",
        source_context: "企業選びの軸.md",
      },
    ];

    const state = renderSelfUnderstandingAssessmentState({
      bank,
      answers,
      analysisCatalog: TEST_ANALYSIS_CATALOG,
      traitCatalog: TEST_TRAIT_CATALOG,
      notes: [{ path: "01_direction/criteria/企業選びの軸.md", content: "強い人から深く問われる環境。" }],
    });

    expect(state).toContain("リセット前の旧A/B回答は、仮説や既存ノート照合の根拠として扱わない。");
    expect(state).toContain("| answered_total | 0 |");
    expect(state).toContain("| unanswered_total | 1 |");
    expect(state).toContain("| no_hypothesis |  |  |  |  |  |  |");
    expect(state).toContain("| no_relation | 未照合 |  |  | 回答ログがないため既存ノートとの照合対象がない。 |");
    expect(state).toContain("| 2 | growth_condition | 自分で試す方が伸びるか、強く問われる方が伸びるかの幹質問が未回答のため、現在のキューで回答を得る。 |  |");
    expect(state).not.toContain("SQ-20260624-002");
    expect(state).not.toContain("旧B側寄り");
  });
});

describe("career-vault-question-generator validation", () => {
  it("uses codex exec arguments supported by the installed CLI", () => {
    expect(codexExecArgs("/tmp/vault", "/tmp/last-message.txt")).toEqual([
      "exec",
      "--ignore-user-config",
      "--ignore-rules",
      "-C",
      "/tmp/vault",
      "--sandbox",
      "read-only",
      "--output-last-message",
      "/tmp/last-message.txt",
      "-",
    ]);
    expect(codexExecArgs("/tmp/vault", "/tmp/last-message.txt")).not.toContain("--ask-for-approval");
  });

  it("builds codex candidates without pinning one installed path", () => {
    expect(codexCommandCandidates({ CODEX_BIN: "/custom/bin/codex" })).toEqual([
      "/custom/bin/codex",
      "codex",
      expect.stringMatching(/\/\.npm-global\/bin\/codex$/),
      expect.stringMatching(/\/\.local\/bin\/codex$/),
      "/usr/local/bin/codex",
      "/usr/bin/codex",
    ]);
    expect(codexCommandCandidates({ CAREER_VAULT_CODEX_CANDIDATES: "/opt/codex:/usr/bin/codex" })).toEqual([
      "/opt/codex",
      "/usr/bin/codex",
      "codex",
      expect.stringMatching(/\/\.npm-global\/bin\/codex$/),
      expect.stringMatching(/\/\.local\/bin\/codex$/),
      "/usr/local/bin/codex",
    ]);
  });

  it("treats CODEX_BIN as a priority candidate instead of a hard pin", () => {
    const compatibleHelp = [
      "--ignore-user-config",
      "--ignore-rules",
      "-s, --sandbox <SANDBOX_MODE>",
      "-C, --cd <DIR>",
      "-o, --output-last-message <FILE>",
    ].join("\n");
    const oldHelp = "-s, --sandbox <SANDBOX_MODE>\n-C, --cd <DIR>\n-o, --output-last-message <FILE>\n";

    const resolved = resolveCodexExec({
      candidates: codexCommandCandidates({
        CODEX_BIN: "/usr/bin/codex",
        CAREER_VAULT_CODEX_CANDIDATES: "/home/sota411/.npm-global/bin/codex",
      }),
      runHelp: (command) => ({
        status: 0,
        stdout: command === "/home/sota411/.npm-global/bin/codex" ? compatibleHelp : oldHelp,
        stderr: "",
      }),
    });

    expect(resolved).toEqual({ command: "/home/sota411/.npm-global/bin/codex" });
  });

  it("detects old codex exec help that cannot run the automation flags", () => {
    const oldHelp = "Options:\n  -s, --sandbox <SANDBOX_MODE>\n  -C, --cd <DIR>\n  -o, --output-last-message <FILE>\n";
    expect(missingCodexExecFeatures(oldHelp)).toEqual(["--ignore-user-config", "--ignore-rules"]);
  });

  it("selects the first codex exec candidate that supports the required flags", () => {
    const compatibleHelp = [
      "--ignore-user-config",
      "--ignore-rules",
      "-s, --sandbox <SANDBOX_MODE>",
      "-C, --cd <DIR>",
      "-o, --output-last-message <FILE>",
    ].join("\n");
    const oldHelp = "-s, --sandbox <SANDBOX_MODE>\n-C, --cd <DIR>\n-o, --output-last-message <FILE>\n";
    const calls = [];

    const resolved = resolveCodexExec({
      candidates: ["/usr/bin/codex", "/home/sota411/.npm-global/bin/codex"],
      runHelp: (command) => {
        calls.push(command);
        return {
          status: 0,
          stdout: command === "/usr/bin/codex" ? oldHelp : compatibleHelp,
          stderr: "",
        };
      },
    });

    expect(resolved).toEqual({ command: "/home/sota411/.npm-global/bin/codex" });
    expect(calls).toEqual(["/usr/bin/codex", "/home/sota411/.npm-global/bin/codex"]);
  });

  it("fails explicitly when no codex exec candidate is compatible", () => {
    expect(() => resolveCodexExec({
      candidates: ["/usr/bin/codex"],
      runHelp: () => ({
        status: 0,
        stdout: "-s, --sandbox <SANDBOX_MODE>\n-C, --cd <DIR>\n-o, --output-last-message <FILE>\n",
        stderr: "",
      }),
    })).toThrow("no compatible codex exec found; checked /usr/bin/codex: missing --ignore-user-config, --ignore-rules");
  });

  it("parses codex exec timeout from a positive integer", () => {
    expect(parseCodexExecTimeoutMs(undefined)).toBe(600000);
    expect(parseCodexExecTimeoutMs("120000")).toBe(120000);
    expect(() => parseCodexExecTimeoutMs("0")).toThrow("CODEX_EXEC_TIMEOUT_MS must be a positive integer");
    expect(() => parseCodexExecTimeoutMs("abc")).toThrow("CODEX_EXEC_TIMEOUT_MS must be a positive integer");
  });

  it("parses git porcelain paths without dropping leading digits", () => {
    expect(parsePorcelainPath(" M 00_self/identity/自己理解プロフィール.md")).toBe("00_self/identity/自己理解プロフィール.md");
    expect(parsePorcelainPath("M  00_self/identity/自己理解プロフィール.md")).toBe("00_self/identity/自己理解プロフィール.md");
    expect(parsePorcelainPath("R  old.md -> 02_work/vault_ops/自己理解質問バンク.md")).toBe("02_work/vault_ops/自己理解質問バンク.md");
    expect(parsePorcelainPaths(" M 00_self/identity/自己理解アセスメント状態.md\n M 00_self/identity/自己理解プロフィール.md\n")).toEqual([
      "00_self/identity/自己理解アセスメント状態.md",
      "00_self/identity/自己理解プロフィール.md",
    ]);
  });

  it("updates derived understanding files without generating questions when no job is queued", async () => {
    const commitAndPush = vi.fn();
    const result = await runGenerator({
      ensureCleanWorktree: vi.fn(),
      syncRepository: vi.fn(),
      loadJobState: vi.fn(() => ({ jobs: [] })),
      updateSelfUnderstandingProfile: vi.fn(() => true),
      updateSelfUnderstandingAssessmentState: vi.fn(() => true),
      updateJob: vi.fn(),
      generateQuestions: vi.fn(),
      appendQuestions: vi.fn(),
      commitAndPush,
      sendCompletionNotifications: vi.fn(),
      log: vi.fn(),
    });

    expect(result).toEqual({ status: "no-job", profileUpdated: true, assessmentStateUpdated: true });
    expect(commitAndPush).toHaveBeenCalledWith("docs: 自己理解状態を更新");
  });

  it("does not commit when no job is queued and derived files are current", async () => {
    const commitAndPush = vi.fn();
    const result = await runGenerator({
      ensureCleanWorktree: vi.fn(),
      syncRepository: vi.fn(),
      loadJobState: vi.fn(() => ({ jobs: [] })),
      updateSelfUnderstandingProfile: vi.fn(() => false),
      updateSelfUnderstandingAssessmentState: vi.fn(() => false),
      updateJob: vi.fn(),
      generateQuestions: vi.fn(),
      appendQuestions: vi.fn(),
      commitAndPush,
      sendCompletionNotifications: vi.fn(),
      log: vi.fn(),
    });

    expect(result).toEqual({ status: "no-job", profileUpdated: false, assessmentStateUpdated: false });
    expect(commitAndPush).not.toHaveBeenCalled();
  });

  it("updates assessment state before and after queued question generation", async () => {
    const calls = [];
    const generated = assignQuestionIds([GENERATED_QUESTION], EXISTING_GENERATION_BANK);
    const result = await runGenerator({
      ensureCleanWorktree: vi.fn(),
      syncRepository: vi.fn(),
      loadJobState: vi.fn(() => ({
        jobs: [{ id: "QG-20260624-abcdef", status: "queued" }],
      })),
      updateSelfUnderstandingProfile: vi.fn(() => {
        calls.push("profile");
        return true;
      }),
      updateSelfUnderstandingAssessmentState: vi.fn(() => {
        calls.push("assessment");
        return true;
      }),
      updateJob: vi.fn((_jobId, status) => {
        calls.push(`job:${status}`);
      }),
      generateQuestions: vi.fn(() => {
        calls.push("generate");
        return generated;
      }),
      appendQuestions: vi.fn(() => {
        calls.push("append");
      }),
      commitAndPush: vi.fn(() => {
        calls.push("commit");
      }),
      sendCompletionNotifications: vi.fn(),
      log: vi.fn(),
    });

    expect(result).toEqual({ status: "completed", jobId: "QG-20260624-abcdef", addedCount: 1 });
    expect(calls).toEqual([
      "job:running",
      "profile",
      "assessment",
      "generate",
      "append",
      "profile",
      "assessment",
      "job:completed",
      "commit",
    ]);
  });

  it("includes the assessment state file in the codex prompt context", () => {
    const prompt = buildCodexPrompt({
      jobId: "QG-20260624-abcdef",
      bank: EXISTING_GENERATION_BANK,
      remaining: EXISTING_GENERATION_BANK,
      request: { trunk: 1, branch: 0, total: 1 },
      analysisCatalog: TEST_ANALYSIS_CATALOG,
      traitCatalog: TEST_TRAIT_CATALOG,
      readFile: (path) => {
        if (path === ASSESSMENT_STATE_PATH) {
          return "# 自己理解アセスメント状態\n\n状態ファイル本文";
        }
        if (path === "02_work/vault_ops/自己理解質問生成_loop.md") {
          return "# loop";
        }
        return "";
      },
    });

    expect(prompt).toContain(`## ${ASSESSMENT_STATE_PATH}\n\n# 自己理解アセスメント状態\n\n状態ファイル本文`);
    expect(prompt).toContain("agree_meaning");
    expect(prompt).toContain("disagree_meaning");
    expect(prompt).toContain("trait_axis_id");
    expect(prompt).toContain("agree_trait_pole_id");
    expect(prompt).toContain("未カバー心理特性");
    expect(prompt).toContain("今回作るべき心理特性スロット");
  });

  it("plans generation slots by balancing queued trait coverage", () => {
    const remaining = [
      { ...EXISTING_GENERATION_BANK[0], id: "SQ-20260624-001", trait_axis_id: "conscientiousness" },
      { ...EXISTING_GENERATION_BANK[0], id: "SQ-20260624-002", trait_axis_id: "conscientiousness" },
      { ...EXISTING_GENERATION_BANK[0], id: "SQ-20260624-003", trait_axis_id: "openness" },
      { ...EXISTING_GENERATION_BANK[0], id: "SQ-20260624-004", trait_axis_id: "agreeableness" },
      { ...EXISTING_GENERATION_BANK[0], id: "SQ-20260624-005", trait_axis_id: "agreeableness" },
      { ...EXISTING_GENERATION_BANK[0], id: "SQ-20260624-006", trait_axis_id: "agreeableness" },
    ];

    const request = generationRequest({ remaining, traitCatalog: TEST_TRAIT_CATALOG, traitIndex: TEST_TRAIT_INDEX });

    expect(request).toMatchObject({ trunk: 3, branch: 0, total: 3, target_queue_per_trait: 2 });
    expect(request.slots.map((slot) => [slot.trait_axis_id, slot.coverage_role])).toEqual([
      ["openness", "trunk"],
      ["extraversion", "trunk"],
      ["extraversion", "trunk"],
    ]);
  });

  it("creates a balanced extra branch batch when every trait already has enough queued questions", () => {
    const remaining = ["conscientiousness", "openness", "extraversion", "agreeableness"]
      .flatMap((trait, traitIndex) => [0, 1, 2].map((index) => ({
        ...EXISTING_GENERATION_BANK[0],
        id: `SQ-20260624-${traitIndex}${index}`,
        trait_axis_id: trait,
      })));

    const request = generationRequest({ remaining, traitCatalog: TEST_TRAIT_CATALOG, traitIndex: TEST_TRAIT_INDEX });

    expect(request).toMatchObject({ trunk: 0, branch: 4, total: 4 });
    expect(request.slots.map((slot) => [slot.trait_axis_id, slot.coverage_role])).toEqual([
      ["conscientiousness", "branch"],
      ["openness", "branch"],
      ["extraversion", "branch"],
      ["agreeableness", "branch"],
    ]);
  });

  it("keeps generated ids and statuses under script control", () => {
    const assigned = assignQuestionIds([
      {
        ...GENERATED_QUESTION,
        id: "SQ-19990101-999",
        status: "retired",
        created_at: "1999-01-01",
      },
    ], EXISTING_GENERATION_BANK);

    expect(assigned[0].id).toMatch(/^SQ-\d{8}-\d{3}$/);
    expect(assigned[0].id).not.toBe("SQ-19990101-999");
    expect(assigned[0].status).toBe("queued");
    expect(assigned[0].created_at).not.toBe("1999-01-01");
  });

  it("rejects empty generated fields and invalid branch parents", () => {
    const valid = assignQuestionIds([GENERATED_QUESTION], EXISTING_GENERATION_BANK);

    expect(validateGeneratedQuestions(valid, { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toEqual(
      valid,
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], question_text: "" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow("question_text is required");
    expect(() => validateGeneratedQuestions([
      { ...valid[0], question_text: "自己理解を進める時、今の自分に必要なのはどちらですか。" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "question_text must be a single agree/disagree statement",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], question_text: "作ったものに納得できる条件として、技術選定や設計判断を説明できることは外せない。" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "question_text must not be one-sided",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], question_text: "新しい技術を学ぶ時は、とても重要な基礎理解である。" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "question_text must not be one-sided",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], parent_id: "SQ-20260624-999" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "branch parent_id must reference an existing question",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], pole_a: "A側" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow("pole_a must be 賛成");
    expect(() => validateGeneratedQuestions([
      { ...valid[0], pole_b: "B側" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow("pole_b must be 反対");
    expect(() => validateGeneratedQuestions([
      { ...valid[0], agree_meaning: "賛成" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "agree_meaning must describe a semantic value",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], disagree_meaning: "反対" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "disagree_meaning must describe a semantic value",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], trait_axis_id: "unknown_trait" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "trait_axis_id is unknown",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], agree_trait_pole_id: "unknown_pole" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "agree_trait_pole_id is invalid",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], trait_source: "unknown_source" },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "trait_source contains an unknown source",
    );
    expect(() => validateGeneratedQuestions([
      { ...valid[0], question_text: EXISTING_GENERATION_BANK[0].question_text },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "question_text is too similar to an existing question",
    );
    expect(validateGeneratedQuestions([
      {
        ...valid[0],
        question_text: "曖昧な課題では、先に認識合わせをして合意を作り、個人で小さく試す時間は後回しにしたい。",
      },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toEqual([
      {
        ...valid[0],
        question_text: "曖昧な課題では、先に認識合わせをして合意を作り、個人で小さく試す時間は後回しにしたい。",
      },
    ]);
    expect(validateGeneratedQuestions([
      {
        ...valid[0],
        question_text: "ユーザー価値がとても重要な施策でも、設計上の違和感が強いなら、まずリスクを減らしたい。",
      },
    ], { trunk: 0, branch: 1, total: 1 }, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toEqual([
      {
        ...valid[0],
        question_text: "ユーザー価値がとても重要な施策でも、設計上の違和感が強いなら、まずリスクを減らしたい。",
      },
    ]);
  });

  it("rejects generated questions that do not match requested trait slots", () => {
    const request = {
      trunk: 2,
      branch: 0,
      total: 2,
      slots: [
        { trait_axis_id: "openness", coverage_role: "trunk" },
        { trait_axis_id: "extraversion", coverage_role: "trunk" },
      ],
    };
    const generated = assignQuestionIds([
      {
        ...GENERATED_QUESTION,
        coverage_role: "trunk",
        parent_id: "",
        trait_axis_id: "openness",
        question_text: "自己理解では、すぐ役立つ強みを深掘りするよりも、まだ試していない領域にも時間を配りたい。",
      },
      {
        ...GENERATED_QUESTION,
        coverage_role: "trunk",
        parent_id: "",
        axis: "learning_with_feedback",
        analysis_axis_id: "growth_condition",
        agree_pole_id: "dense_feedback",
        disagree_pole_id: "self_directed_trial",
        tags: "growth",
        trait_axis_id: "extraversion",
        agree_trait_pole_id: "outward_energy",
        disagree_trait_pole_id: "reserved_independent",
        question_text: "学びを深める時は、一人で試す時間が減っても、早めに周囲へ見せて問いを受けたい。",
      },
    ], EXISTING_GENERATION_BANK);

    expect(validateGeneratedQuestions(generated, request, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toEqual(generated);
    expect(() => validateGeneratedQuestions([
      { ...generated[0], trait_axis_id: "conscientiousness" },
      generated[1],
    ], request, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "generated question trait slots are invalid",
    );
  });

  it("rejects duplicate trait and analysis pairs in one generated batch", () => {
    const request = {
      trunk: 2,
      branch: 0,
      total: 2,
      slots: [
        { trait_axis_id: "openness", coverage_role: "trunk" },
        { trait_axis_id: "openness", coverage_role: "trunk" },
      ],
    };
    const generated = assignQuestionIds([
      {
        ...GENERATED_QUESTION,
        coverage_role: "trunk",
        parent_id: "",
        trait_axis_id: "openness",
        question_text: "自己理解では、すぐ役立つ強みを深掘りするよりも、まだ試していない領域にも時間を配りたい。",
      },
      {
        ...GENERATED_QUESTION,
        coverage_role: "trunk",
        parent_id: "",
        trait_axis_id: "openness",
        axis: "new_topic_sampling",
        question_text: "学びの計画では、成果に近いテーマへ絞るよりも、遠い領域にも少しずつ触れておきたい。",
      },
    ], EXISTING_GENERATION_BANK);

    expect(() => validateGeneratedQuestions(generated, request, EXISTING_GENERATION_BANK, TEST_ANALYSIS_INDEX, TEST_TRAIT_INDEX)).toThrow(
      "generated trait/analysis pair is duplicated",
    );
  });

  it("accepts only a bare JSON array from codex output", () => {
    expect(extractJson("[{\"domain\":\"personality_values\"}]")).toBe("[{\"domain\":\"personality_values\"}]");
    expect(() => extractJson("```json\n[]\n```")).toThrow("codex output must be a JSON array only");
    expect(() => extractJson("result: []")).toThrow("codex output must be a JSON array only");
  });

  it("keeps failure messages safe for markdown tables", () => {
    expect(tableSafeMessage("codex failed\nline 2 | secret-ish context")).toBe(
      "codex failed line 2 / secret-ish context",
    );
    expect(tableSafeMessage("")).toBe("unknown error");
  });
});

describe("appendSelfUnderstandingAnswer", () => {
  it("creates the answer log when it does not exist and appends one table row", async () => {
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: QUESTION_BANK_MARKDOWN },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
    });

    const result = await appendSelfUnderstandingAnswer({
      env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
      questionId: "SQ-20260624-001",
      answer: "A1",
      answeredAt: new Date("2026-06-24T03:00:00.000Z"),
      readVaultFile: store.readVaultFile,
      updateVaultFile: store.updateVaultFile,
    });

    expect(result).toMatchObject({
      questionId: "SQ-20260624-001",
      commitSha: "commit-sha",
    });
    expect(store.updateVaultFile).toHaveBeenCalledWith(expect.objectContaining({
      path: QUESTION_LOG_PATH,
      sha: "",
      message: "self-understanding: answer SQ-20260624-001",
    }));
    const content = store.updateVaultFile.mock.calls[0][0].content;
    expect(content).toContain("# 自己理解質問ログ");
    expect(content).toContain("| SQ-20260624-001 | 2026-06-24 | personality_values | uncertainty_basis |");
    expect(content).toContain("| 賛成 | 反対 | A1 |");
    expect(content).toContain("A1");
  });

  it("rejects unknown and already answered questions without writing", async () => {
    const answeredLog = `# 自己理解質問ログ

## 回答ログ

| id | asked_at | domain | axis | pole_a | pole_b | answer | question_intent | source_context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | 2026-06-24 | personality_values | uncertainty_basis | 賛成 | 反対 | A1 | intent | context |
`;
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: QUESTION_BANK_MARKDOWN },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
      [QUESTION_LOG_PATH]: { sha: "log-sha", content: answeredLog },
    });

    await expect(
      appendSelfUnderstandingAnswer({
        env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
        questionId: "SQ-20260624-999",
        answer: "A1",
        answeredAt: new Date("2026-06-24T03:00:00.000Z"),
        readVaultFile: store.readVaultFile,
        updateVaultFile: store.updateVaultFile,
      }),
    ).rejects.toMatchObject({ status: 404, message: "Question not found" });

    await expect(
      appendSelfUnderstandingAnswer({
        env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
        questionId: "SQ-20260624-001",
        answer: "A1",
        answeredAt: new Date("2026-06-24T03:00:00.000Z"),
        readVaultFile: store.readVaultFile,
        updateVaultFile: store.updateVaultFile,
      }),
    ).rejects.toMatchObject({ status: 409, message: "Question already answered" });
    expect(store.updateVaultFile).not.toHaveBeenCalled();
  });
});

describe("verifyCloudflareAccessJwt", () => {
  it("accepts a valid Cloudflare Access JWT for the allowed email", async () => {
    const { token, jwks } = await accessToken();
    const fetchMock = vi.fn().mockResolvedValue(Response.json(jwks));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      verifyCloudflareAccessJwt(
        new Request("https://capture.sota411.me/", {
          headers: { "Cf-Access-Jwt-Assertion": token },
        }),
        ACCESS_ENV,
      ),
    ).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      "https://sota411.cloudflareaccess.com/cdn-cgi/access/certs",
      expect.any(Object),
    );
    vi.unstubAllGlobals();
  });

  it("rejects a token with the wrong audience", async () => {
    const { token, jwks } = await accessToken({ aud: "wrong-audience" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(jwks)));

    await expect(
      verifyCloudflareAccessJwt(
        new Request("https://capture.sota411.me/", {
          headers: { "Cf-Access-Jwt-Assertion": token },
        }),
        ACCESS_ENV,
      ),
    ).rejects.toMatchObject({
      status: 403,
      message: "Invalid Cloudflare Access token",
    });
    vi.unstubAllGlobals();
  });

  it("rejects a valid token for a different email", async () => {
    const { token, jwks } = await accessToken({ email: "other@example.com" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(jwks)));

    await expect(
      verifyCloudflareAccessJwt(
        new Request("https://capture.sota411.me/", {
          headers: { "Cf-Access-Jwt-Assertion": token },
        }),
        ACCESS_ENV,
      ),
    ).rejects.toMatchObject({
      status: 403,
      message: "Email is not allowed",
    });
    vi.unstubAllGlobals();
  });
});

describe("writeCaptureToGitHub", () => {
  it("writes markdown content with GitHub Contents API and requires a 201 response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ commit: { sha: "abc123" } }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const sha = await writeCaptureToGitHub({
      env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
      path: "03_journal/inbox/2026/06/test.md",
      content: "hello vault",
    });

    expect(sha).toBe("abc123");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/sota411/vault/contents/03_journal/inbox/2026/06/test.md",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          "Authorization": "Bearer token-value",
          "X-GitHub-Api-Version": "2022-11-28",
        }),
      }),
    );
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(requestBody).toMatchObject({
      branch: "main",
      content: "aGVsbG8gdmF1bHQ=",
      message: "capture: add 03_journal/inbox/2026/06/test.md",
      author: {
        name: "sota411 capture",
        email: "capture@sota411.me",
      },
      committer: {
        name: "sota411 capture",
        email: "capture@sota411.me",
      },
    });
    vi.unstubAllGlobals();
  });

  it("maps GitHub path conflicts to a 409 CaptureError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ message: "Already exists" }, { status: 409 })));

    await expect(
      writeCaptureToGitHub({
        env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
        path: "03_journal/inbox/2026/06/test.md",
        content: "hello vault",
      }),
    ).rejects.toMatchObject({
      name: "CaptureError",
      status: 409,
      message: "Capture path already exists",
    });
    vi.unstubAllGlobals();
  });

  it("maps GitHub create validation conflicts to a 409 CaptureError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ message: "\"sha\" wasn't supplied." }, { status: 422 })),
    );

    await expect(
      writeCaptureToGitHub({
        env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
        path: "03_journal/inbox/2026/06/test.md",
        content: "hello vault",
      }),
    ).rejects.toMatchObject({
      name: "CaptureError",
      status: 409,
      message: "Capture path already exists",
    });
    vi.unstubAllGlobals();
  });

  it("maps other GitHub API failures to a 502 CaptureError", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ message: "Bad credentials" }, { status: 401 })));

    await expect(
      writeCaptureToGitHub({
        env: { ...BASE_ENV, GITHUB_TOKEN: "token-value" },
        path: "03_journal/inbox/2026/06/test.md",
        content: "hello vault",
      }),
    ).rejects.toMatchObject({
      name: "CaptureError",
      status: 502,
      message: "GitHub write failed",
    });
    vi.unstubAllGlobals();
    errorSpy.mockRestore();
  });
});

describe("buildCapturePath", () => {
  it("creates short article filenames with Asia/Tokyo calendar parts", () => {
    const path = buildCapturePath(
      {
        target: "knowledge",
        url: "https://example.com/article?utm=tracking#section",
        sourceHost: "example.com",
        titleShort: "Example Article: Product Ideas With Very Long Tail",
      },
      new Date("2026-06-14T15:01:02.000Z"),
      "abc123ffff",
    );

    expect(path).toBe("04_knowledge/inbox/2026/06/2026-06-15_記事_example-article-product-ideas-wi_abc123.md");
    expect(path.split("/").at(-1).length).toBeLessThanOrEqual(64);
  });

  it("uses post and memo kinds", () => {
    expect(
      buildCapturePath(
        { target: "knowledge", url: "https://x.com/sota411/status/1", sourceHost: "x.com", titleShort: "X Post" },
        new Date("2026-06-14T15:01:02.000Z"),
        "abcdef1234",
      ),
    ).toBe("04_knowledge/inbox/2026/06/2026-06-15_投稿_x-post_abcdef.md");
    expect(
      buildCapturePath(
        { target: "journal", url: "", titleShort: "面接で聞くこと" },
        new Date("2026-06-14T15:01:02.000Z"),
        "abcdef1234",
      ),
    ).toBe("03_journal/inbox/2026/06/2026-06-15_メモ_面接で聞くこと_abcdef.md");
  });
});

describe("fetchUrlTitleFromUrl", () => {
  it("extracts and decodes an HTML title", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("<!doctype html><title>Design &amp; Notes</title><main>body</main>", {
          headers: { "Content-Type": "text/html" },
        }),
      ),
    );

    await expect(fetchUrlTitleFromUrl("https://example.com/article")).resolves.toBe("Design & Notes");
    vi.unstubAllGlobals();
  });

  it("skips direct SSRF targets", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const urls = [
      "http://localhost/a",
      "http://service.localhost/a",
      "http://127.0.0.1/a",
      "http://10.0.0.1/a",
      "http://172.16.0.1/a",
      "http://192.168.0.1/a",
      "http://169.254.0.1/a",
      "http://[::1]/a",
      "http://[::]/a",
      "http://[fe80::1]/a",
      "http://[fe90::1]/a",
      "http://[febf::1]/a",
      "http://[fc00::1]/a",
      "http://[::ffff:127.0.0.1]/a",
      "file:///etc/passwd",
    ];

    for (const url of urls) {
      await expect(fetchUrlTitleFromUrl(url)).resolves.toBe("");
    }
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("does not fetch a forbidden redirect target", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { Location: "http://[fe90::1]/private" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchUrlTitleFromUrl("https://example.com/redirect")).resolves.toBe("");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("follows up to three safe redirects", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/2" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/3" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/4" } }))
      .mockResolvedValueOnce(new Response("<title>Redirected Title</title>"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchUrlTitleFromUrl("https://a.example/1")).resolves.toBe("Redirected Title");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    vi.unstubAllGlobals();
  });

  it("stops when a fourth redirect would be required", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/2" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/3" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/4" } }))
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: "https://a.example/5" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchUrlTitleFromUrl("https://a.example/1")).resolves.toBe("");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    vi.unstubAllGlobals();
  });
});

describe("createHandler PWA routes", () => {
  it("serves a manifest with a POST share target", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/manifest.webmanifest"), BASE_ENV);
    const manifest = await response.json();

    expect(response.headers.get("content-type")).toContain("application/manifest+json");
    expect(manifest).toMatchObject({
      id: "/",
      name: "キャリアVault Capture",
      short_name: "Vault Capture",
      description: "Obsidian のキャリアVaultへメモとURLをすばやく保存するためのキャプチャ画面です。",
      start_url: "/",
      scope: "/",
      display: "standalone",
      share_target: {
        action: "/share",
        method: "POST",
        enctype: "application/x-www-form-urlencoded",
        params: { title: "title", text: "text", url: "url" },
      },
    });
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }),
        expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }),
      ]),
    );
  });

  it("serves installable PNG icons in 8-bit RGBA format", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const icon192 = await handler(new Request("https://capture.sota411.me/icons/icon-192.png"), BASE_ENV);
    const icon512 = await handler(new Request("https://capture.sota411.me/icons/icon-512.png"), BASE_ENV);

    for (const response of [icon192, icon512]) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(response.headers.get("content-type")).toBe("image/png");
      expect(bytes.slice(0, 8)).toEqual(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(bytes[24]).toBe(8);
      expect(bytes[25]).toBe(6);
    }
  });

  it("serves the capture page with manifest and service worker registration", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/?title=Shared&url=https://example.com"), BASE_ENV);
    const html = await response.text();
    const csp = response.headers.get("content-security-policy");
    const topbar = extractHeaderBlock(html, '<header class="composer-topbar">');

    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">');
    expect(html).toContain('name="route_nonce"');
    expect(html).toContain('id="install-diagnostics"');
    expect(html).toContain('id="install-app"');
    expect(topbar).toContain('class="mode-switch"');
    expect(topbar).toContain('href="/" aria-current="page"');
    expect(topbar).toContain('href="/self-understanding"');
    expect(topbar).toContain('href="/memos"');
    expect(topbar).toContain('href="/answers"');
    expect(topbar).toContain('href="/study"');
    expect(html).toContain('<button id="install-app" class="install-button" type="button" aria-label="PWAとしてインストール" hidden>');
    expect(html).toContain("PWA状態を確認");
    expect(html).toContain("PWAとしてインストール");
    expect(html).toContain('<details id="metadata-panel" class="metadata-panel" open>');
    expect(html).toContain("<summary>詳細（任意）</summary>");
    expect(html).toContain('<fieldset class="target-control">');
    expect(html).toContain('<legend class="target-label">保存先</legend>');
    expect(html).toContain("navigator.serviceWorker.register");
    expect(csp).toContain("manifest-src 'self'");
    expect(csp).toContain("worker-src 'self'");
  });

  it("renders Android embed pages without duplicate PWA navigation or install controls", async () => {
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      createNonce: () => "android-nonce",
    });
    const routes = ["/share", "/self-understanding", "/memos", "/answers", "/study"];

    for (const route of routes) {
      const response = await handler(new Request(`https://capture.sota411.me${route}?embed=1`), BASE_ENV);
      const html = await response.text();

      expect(response.status).toBe(200);
      expect(html).not.toContain('class="mode-switch"');
      expect(html).not.toContain('id="install-diagnostics"');
      expect(html).not.toContain('id="install-app"');
    }
  });

  it("keeps Android embed mode opt-in", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/memos?embed=true"), BASE_ENV);
    const html = await response.text();

    expect(html).toContain('class="mode-switch"');
  });

  it("serves the Android capture broker without exposing its route nonce", async () => {
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      createNonce: () => "android-nonce",
    });
    const page = await handler(new Request("https://capture.sota411.me/share?embed=1"), BASE_ENV);
    const html = await page.text();
    const scriptResponse = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await scriptResponse.text();

    expect(html).toContain('name="route_nonce" value="android-nonce"');
    expect(html).toContain('data-android-embed="true"');
    expect(script).toContain('window.CaptureAndroid.onmessage = handleAndroidMessage;');
    expect(script).toContain('postAndroidMessage({ v: 1, type: "ready" });');
    expect(script).toContain('message.type !== "capture.submit"');
    expect(script).toContain('requestId: message.requestId');
    expect(script).toContain('type: "capture.result"');
    expect(script).toContain('type: "auth.required"');
    expect(script.match(/fetch\("\/api\/capture"/g)).toHaveLength(1);
    expect(script).toContain('credentials: "same-origin"');
    expect(script).toContain('"X-Capture-Request": "1"');
    expect(script).not.toContain('routeNonce: message.payload');
  });

  it("submits a validated Android message through the existing capture boundary", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const scriptResponse = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await scriptResponse.text();
    const fetch = vi.fn(async () => new Response(JSON.stringify({
      ok: true,
      path: "04_knowledge/inbox/demo.md",
      source: "android",
    }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    }));
    const broker = runAndroidCaptureBroker(script, fetch);

    expect(JSON.parse(broker.CaptureAndroid.postMessage.mock.calls[0][0])).toEqual({ v: 1, type: "ready" });
    await broker.CaptureAndroid.onmessage({
      data: JSON.stringify({
        v: 1,
        type: "capture.submit",
        requestId: "request-1",
        payload: { title: "Demo", text: "https://example.com", url: "", target: "auto" },
      }),
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    const [path, options] = fetch.mock.calls[0];
    expect(path).toBe("/api/capture");
    expect(options).toMatchObject({
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Capture-Request": "1" },
    });
    expect(JSON.parse(options.body)).toEqual({
      title: "Demo",
      text: "https://example.com",
      url: "",
      target: "knowledge",
      routeNonce: "server-route-nonce",
    });
    expect(JSON.parse(broker.CaptureAndroid.postMessage.mock.calls[1][0])).toEqual({
      v: 1,
      type: "capture.result",
      requestId: "request-1",
      ok: true,
      path: "04_knowledge/inbox/demo.md",
      source: "android",
      status: 201,
      message: "保存しました",
    });
    expect(broker.window.location.reload).toHaveBeenCalledTimes(1);
  });

  it("uses the same complete-URL rule for Android automatic routing as the PWA", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const scriptResponse = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await scriptResponse.text();
    const fetch = vi.fn(async () => new Response(JSON.stringify({
      ok: true,
      path: "03_journal/inbox/demo.md",
      source: "android",
    }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    }));
    const broker = runAndroidCaptureBroker(script, fetch);

    await broker.CaptureAndroid.onmessage({
      data: JSON.stringify({
        v: 1,
        type: "capture.submit",
        requestId: "request-incomplete-url",
        payload: { title: "", text: "See https://", url: "", target: "auto" },
      }),
    });

    expect(JSON.parse(fetch.mock.calls[0][1].body).target).toBe("journal");
  });

  it("rejects an oversized UTF-8 capture body before fetch", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const scriptResponse = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await scriptResponse.text();
    const fetch = vi.fn();
    const broker = runAndroidCaptureBroker(script, fetch);

    await broker.CaptureAndroid.onmessage({
      data: JSON.stringify({
        v: 1,
        type: "capture.submit",
        requestId: "request-large-utf8",
        payload: { title: "", text: "あ".repeat(12_000), url: "", target: "journal" },
      }),
    });

    expect(fetch).not.toHaveBeenCalled();
    expect(JSON.parse(broker.CaptureAndroid.postMessage.mock.calls[1][0])).toMatchObject({
      type: "capture.result",
      requestId: "request-large-utf8",
      ok: false,
      status: 413,
    });
  });

  it("does not reload or recurse when the Android reply channel throws", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const scriptResponse = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await scriptResponse.text();
    const fetch = vi.fn(async () => new Response(JSON.stringify({
      ok: true,
      path: "03_journal/inbox/demo.md",
      source: "android",
    }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    }));
    const postMessage = vi.fn(() => {
      throw new Error("reply proxy disappeared");
    });
    const broker = runAndroidCaptureBroker(script, fetch, postMessage);

    await expect(broker.CaptureAndroid.onmessage({
      data: JSON.stringify({
        v: 1,
        type: "capture.submit",
        requestId: "request-reply-failure",
        payload: { title: "", text: "Demo", url: "", target: "journal" },
      }),
    })).resolves.toBeUndefined();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenCalledTimes(2);
    expect(broker.window.location.reload).not.toHaveBeenCalled();
  });

  it("rejects malformed Android messages before fetch and reports Access HTML", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const scriptResponse = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await scriptResponse.text();
    const fetch = vi.fn(async () => new Response("<!doctype html><title>Access</title>", {
      status: 200,
      headers: { "Content-Type": "text/html" },
    }));
    const broker = runAndroidCaptureBroker(script, fetch);

    await broker.CaptureAndroid.onmessage({ data: "not-json" });
    expect(fetch).not.toHaveBeenCalled();
    expect(JSON.parse(broker.CaptureAndroid.postMessage.mock.calls[1][0])).toMatchObject({
      type: "capture.result",
      ok: false,
      status: 400,
    });

    await broker.CaptureAndroid.onmessage({
      data: JSON.stringify({
        v: 1,
        type: "capture.submit",
        requestId: "request-auth",
        payload: { title: "", text: "Demo", url: "", target: "journal" },
      }),
    });
    expect(JSON.parse(broker.CaptureAndroid.postMessage.mock.calls[2][0])).toMatchObject({
      type: "auth.required",
      requestId: "request-auth",
      ok: false,
      status: 200,
    });
    expect(broker.window.location.reload).not.toHaveBeenCalled();
  });

  it("serves non-sensitive PWA assets without Access JWT validation", async () => {
    const verifyAccessJwt = vi.fn().mockRejectedValue(new Error("Access should not be required"));
    const handler = createHandler({ verifyAccessJwt });
    const routes = [
      "/manifest.webmanifest",
      "/service-worker.js",
      "/assets/capture.css",
      "/assets/capture.js",
      "/assets/self-understanding.js",
      "/assets/memos.js",
      "/assets/answers.js",
      "/assets/study.js",
      "/assets/study-decks.json",
      "/favicon.svg",
      "/icons/icon-192.png",
      "/icons/icon-512.png",
    ];

    for (const route of routes) {
      const response = await handler(new Request(`https://capture.sota411.me${route}`), BASE_ENV);
      expect(response.status).toBe(200);
    }
    expect(verifyAccessJwt).not.toHaveBeenCalled();
  });

  it("registers the service worker from the self-understanding script", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/self-understanding.js"), BASE_ENV);
    const script = await response.text();

    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain('navigator.serviceWorker.register("/service-worker.js")');
  });

  it("uses the measured WebView height for the embedded question screen", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/self-understanding.js"), BASE_ENV);
    const script = await response.text();

    expect(script).toContain('new URLSearchParams(window.location.search).get("embed") === "1"');
    expect(script).toContain('const height = Math.max(1, window.innerHeight) + "px";');
    expect(script).toContain('const repaintHeight = Math.max(1, window.innerHeight - 1) + "px";');
    expect(script).toContain("document.documentElement");
    expect(script).toContain('window.addEventListener("resize", syncEmbeddedViewportHeight);');
  });

  it("serves memo and answer page scripts as parseable static assets", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const memos = await handler(new Request("https://capture.sota411.me/assets/memos.js"), BASE_ENV);
    const answers = await handler(new Request("https://capture.sota411.me/assets/answers.js"), BASE_ENV);
    const memosScript = await memos.text();
    const answersScript = await answers.text();

    expect(memos.status).toBe(200);
    expect(answers.status).toBe(200);
    expect(() => new Function(memosScript)).not.toThrow();
    expect(() => new Function(answersScript)).not.toThrow();
    expect(memosScript).toContain("/api/captures/status");
    expect(answersScript).toContain("/api/self-understanding/insights");
    expect(answersScript).toContain("renderTraits");
    expect(answersScript).toContain("renderTraitRadar");
    expect(answersScript).toContain("traitDisplayProfiles");
    expect(answersScript).toContain("profile.invert ? 100 - rawScore : rawScore");
    expect(answersScript).toContain("情緒安定性");
    expect(answersScript).toContain("trait-list");
  });

  it("renders trait radar and converts emotionality into emotional stability scores", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/answers.js"), BASE_ENV);
    const script = await response.text();
    const baseInsights = {
      totals: { answered: 2, totalQuestions: 2 },
      coverage: {
        multiAnswerClusters: 0,
        clusters: 0,
        conditionalClusters: 0,
        remainingTrunks: [],
      },
      summarySignals: {},
      traitCoverage: { undercoveredTraits: [] },
      clusters: [],
      distribution: { A2: 0, A1: 0, N0: 0, B1: 0, B2: 0 },
      recentAnswers: [],
      tendencies: [],
      updatedAt: "2026/06/26 19:45",
    };
    const emotionalityTrait = (scorePercent) => ({
      id: "emotionality",
      label: "情緒反応性",
      poleALabel: "不安やリスクを早く察知する",
      poleBLabel: "圧力下でも落ち着いて動く",
      minItems: 2,
      targetItems: 4,
      total: 2,
      scorePercent,
      confidence: "輪郭あり",
      reading: "根拠がある傾向です。",
      evidenceIds: ["SQ-1"],
      items: [{
        id: "SQ-1",
        questionText: "<script>alert(1)</script>",
        answerLabel: "強く賛成",
        selectedTraitMeaning: "<bad>",
      }],
    });

    const lowResult = await runAnswersScript(script, {
      ...baseInsights,
      traitSummaries: [emotionalityTrait(100)],
    });
    const lowTraitHtml = lowResult.document.getElementById("trait-list").children.map((child) => child.innerHTML).join("");
    const lowRadarHtml = lowResult.document.getElementById("trait-radar").innerHTML;

    expect(lowRadarHtml).toContain("<svg");
    expect(lowRadarHtml).toContain("情緒安定性");
    expect(lowTraitHtml).toContain("情緒安定性 低め: リスク敏感");
    expect(lowTraitHtml).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(lowTraitHtml).not.toContain("<script>alert(1)</script>");

    const highResult = await runAnswersScript(script, {
      ...baseInsights,
      traitSummaries: [emotionalityTrait(0)],
    });
    const highTraitHtml = highResult.document.getElementById("trait-list").children.map((child) => child.innerHTML).join("");

    expect(highTraitHtml).toContain("情緒安定性 高め: 落ち着く");
  });

  it("keeps the capture page protected by Cloudflare Access", async () => {
    const handler = createHandler();
    const response = await handler(new Request("https://capture.sota411.me/"), ACCESS_ENV);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe("Missing Cloudflare Access token");
  });

  it("serves an install prompt bridge in the page script", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await response.text();

    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain('window.addEventListener("beforeinstallprompt"');
    expect(script).toContain('window.addEventListener("appinstalled"');
    expect(script).toContain("installButton.hidden = !installPrompt || isStandaloneDisplay();");
    expect(script).toContain("installPrompt = event;");
    expect(script).toContain("const choice = await promptEvent.prompt();");
    expect(script).toContain("collectInstallDiagnostics");
    expect(script).toContain("PWA診断");
    expect(script).not.toContain("Chrome のメニューから「ホーム画面に追加」→「インストール」を選んでください");
  });

  it("keeps the memo field as the primary flexible row", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.css"), BASE_ENV);
    const css = await response.text();

    expect(css).toContain("grid-template-rows: auto minmax(220px, 1fr);");
    expect(css).toContain("grid-auto-rows: auto;");
    expect(css).toContain("grid-template-rows: auto minmax(180px, 1fr);");
    expect(css).toContain("overflow-y: auto;");
  });

  it("keeps the shared mode switch compact after adding the study tab", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.css"), BASE_ENV);
    const css = await response.text();
    const modeBlock = extractCssBlock(css, ".mode-switch");
    const linkBlock = extractCssBlock(css, ".mode-switch-link");
    const mobileBlock = extractCssBlock(css, ".composer-topbar .mode-switch,\n  .self-topbar .mode-switch");
    const composerMobileBlock = extractCssBlock(css, ".composer-topbar .mode-switch");

    expect(modeBlock).toContain("grid-template-columns: repeat(5, minmax(42px, 1fr));");
    expect(linkBlock).toContain("padding: 0 3px;");
    expect(linkBlock).toContain("font-size: 10px;");
    expect(mobileBlock).toContain("width: clamp(230px, 72vw, 280px);");
    expect(composerMobileBlock).toContain("flex: 0 0 clamp(230px, 72vw, 280px);");
  });

  it("allows the memo and answer graphic views to use the page scroll", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.css"), BASE_ENV);
    const css = await response.text();
    const stageBlock = extractCssBlock(css, ".vault-view-stage");
    const graphicShellBlock = extractCssBlock(css, "#memos-app.self-screen,\n#answers-app.self-screen");
    const mobileGraphicShellBlock = extractCssBlock(css, "#memos-app.self-screen,\n#answers-app.self-screen", 1);

    expect(stageBlock).toContain("width: 100%;");
    expect(stageBlock).toContain("max-width: 100%;");
    expect(stageBlock).toContain("min-width: 0;");
    expect(stageBlock).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(graphicShellBlock).toContain("width: min(100%, 1440px);");
    expect(graphicShellBlock).toContain("max-width: 100%;");
    expect(graphicShellBlock).toContain("min-width: 0;");
    expect(graphicShellBlock).toContain("place-content: start center;");
    expect(graphicShellBlock).toContain("align-content: start;");
    expect(graphicShellBlock).toContain("overflow-x: clip;");
    expect(mobileGraphicShellBlock).toContain("width: 100%;");
    expect(mobileGraphicShellBlock).toContain("max-width: 100%;");
    expect(mobileGraphicShellBlock).toContain("height: auto;");
    expect(mobileGraphicShellBlock).toContain("min-height: 100svh;");
    expect(mobileGraphicShellBlock).toContain("overflow-x: clip;");
    expect(mobileGraphicShellBlock).toContain("overflow-y: visible;");
  });

  it("keeps the self-understanding map neutral label centered", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.css"), BASE_ENV);
    const css = await response.text();

    expect(css).toContain("grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);");
    expect(css).toMatch(/\.cluster-scale-labels span:nth-child\(2\) \{\s*justify-self: center;\s*text-align: center;\s*\}/);
  });

  it("serves a service worker that rejects oversized share target payloads before storage", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/service-worker.js"), BASE_ENV);
    const script = await response.text();

    expect(script).toContain("SHARE_MAX_TEXT_LENGTH = 1500");
    expect(script).toContain("share_error=too_large");
    expect(script.indexOf("share_error=too_large")).toBeLessThan(script.indexOf("await saveShare(record)"));
  });

  it("shows the oversized share error after service worker redirect", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/?share_error=too_large"), BASE_ENV);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("共有内容が長すぎます");
  });

  it("does not hide restored share cleanup failures in the page script", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.js"), BASE_ENV);
    const script = await response.text();

    expect(script).toContain("共有一時データの削除に失敗しました");
    expect(script).toContain("await deleteShare(restoredShareId);");
    expect(script).toContain("tx.oncomplete = () => resolve();");
    expect(script).not.toContain("deleteShare(restoredShareId).catch(() => {})");
  });

  it("serves push notification handlers from the service worker", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/service-worker.js"), BASE_ENV);
    const script = await response.text();

    expect(script).toContain('self.addEventListener("push"');
    expect(script).toContain('self.addEventListener("notificationclick"');
    expect(script).toContain("/self-understanding");
  });

  it("serves a service worker that caches study assets without storing Access redirects", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/service-worker.js"), BASE_ENV);
    const script = await response.text();

    expect(script).toContain('const STUDY_CACHE = "capture-study-cache-v3";');
    expect(script).toContain("capture-study-cache-");
    expect(script).toContain('"/study"');
    expect(script).toContain('"/assets/study.js"');
    expect(script).toContain('"/assets/study-decks.json"');
    expect(script).toContain("response.ok && !response.redirected");
    expect(script.indexOf("response.ok && !response.redirected")).toBeLessThan(script.indexOf("cache.put"));
    expect(script.match(/response\.ok && !response\.redirected/g)).toHaveLength(script.match(/cache\.put/g).length);
    expect(script).toContain('event.request.method === "POST" && url.pathname === "/share"');
    expect(script).toContain("networkFirstWithFallback(event.request)");
  });

  it("keeps study question labels visually neutral", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/capture.css"), BASE_ENV);
    const css = await response.text();
    const questionTypeBlock = extractCssBlock(css, ".study-question-type");
    const docLinkBlock = extractCssBlock(css, ".study-doc-link.url-preview");

    expect(questionTypeBlock).not.toContain("#2f6f4e");
    expect(questionTypeBlock).not.toContain("#e8efeb");
    expect(docLinkBlock).not.toContain("#245f45");
    expect(docLinkBlock).not.toContain("border-radius: 999px");
    expect(docLinkBlock).toContain("width: 100%;");
    expect(css).toContain(".url-preview");
  });

  it("accepts POST /share and issues a signed route context", async () => {
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createNonce: () => "nonce-123",
    });
    const response = await handler(
      shareRequest({ title: "Shared title", text: "Shared text", url: "https://example.com/a" }),
      BASE_ENV,
    );
    const html = await response.text();
    const cookie = response.headers.get("set-cookie");

    expect(response.status).toBe(200);
    expect(cookie).toContain("capture_route_context=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Max-Age=600");
    expect(html).toContain("Shared title");
    expect(html).toContain("Shared text");
    expect(html).toContain("https://example.com/a");
    expect(nonceFromHtml(html)).toBe("nonce-123");
  });

  it("rejects oversized share payloads before capture submission", async () => {
    const writeCapture = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
    });
    const response = await handler(shareRequest({ text: "x".repeat(1501) }), BASE_ENV);
    const html = await response.text();

    expect(response.status).toBe(400);
    expect(html).toContain("共有内容が長すぎます");
    expect(writeCapture).not.toHaveBeenCalled();
  });
});

describe("createHandler self-understanding flow", () => {
  it("switches between capture and question modes on the capture page", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/"), BASE_ENV);
    const html = await response.text();
    const topbar = extractHeaderBlock(html, '<header class="composer-topbar">');

    expect(response.status).toBe(200);
    expect(topbar).toContain('class="mode-switch"');
    expect(topbar).toContain('href="/" aria-current="page"');
    expect(topbar).toContain('href="/self-understanding"');
    expect(topbar).toContain('href="/memos"');
    expect(topbar).toContain('href="/answers"');
    expect(topbar).toContain(">質問</a>");
    expect(html).not.toContain('target="_blank"');
  });

  it("serves the answer page and current queued question", async () => {
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: QUESTION_BANK_MARKDOWN },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
    });

    const page = await handler(new Request("https://capture.sota411.me/self-understanding"), BASE_ENV);
    const html = await page.text();
    const topbar = extractHeaderBlock(html, '<header class="self-topbar">');
    const questions = await handler(new Request("https://capture.sota411.me/api/self-understanding/questions"), BASE_ENV);
    const body = await questions.json();

    expect(page.status).toBe(200);
    expect(html).toContain('id="self-understanding-app"');
    expect(html).toContain('class="self-topbar"');
    expect(topbar).toContain('class="mode-switch"');
    expect(topbar).toContain('href="/"');
    expect(topbar).toContain('href="/self-understanding" aria-current="page"');
    expect(topbar).toContain('href="/memos"');
    expect(topbar).toContain('href="/answers"');
    expect(topbar).toContain('href="/study"');
    expect(html).toContain('class="self-screen"');
    expect(html).toContain('id="progress-label"');
    expect(html).toContain('class="self-progress-track"');
    expect(html).toContain('class="self-scale"');
    expect(html).toContain('class="self-scale-circle" data-size="large"');
    expect(html).toContain('class="self-next-button"');
    expect(html).toContain("強く賛成");
    expect(html).toContain("<strong>賛成</strong>");
    expect(html).toContain("<strong>反対</strong>");
    expect(html).toContain(">次へ</button>");
    expect(html).toContain("/assets/self-understanding.js");
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain('name="reason"');
    expect(html).not.toContain("Aに近い");
    expect(html).not.toContain("Bに近い");
    expect(questions.status).toBe(200);
    expect(questions.headers.get("Server-Timing")).toContain("total;dur=");
    expect(body.question).toMatchObject({
      id: "SQ-20260624-001",
      axis: "uncertainty_basis",
      coverageRole: "trunk",
      traitAxisId: "conscientiousness",
      agreeTraitPoleId: "structured_persistent",
      disagreeTraitPoleId: "adaptive_flexible",
      traitSource: "career_context,big_five",
    });
    expect(body.remaining.total).toBe(2);
    expect(body.progress).toEqual({
      answered: 0,
      total: 2,
    });
  });

  it("serves the self-understanding script with progress and circle scale behavior", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/self-understanding.js"), BASE_ENV);
    const script = await response.text();

    expect(response.status).toBe(200);
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain('progressLabel.textContent = total > 0 ? "設問 " + currentNumber + "/" + total : "設問 -/-";');
    expect(script).toContain("progressFill.style.width");
    expect(script).toContain('input.addEventListener("change", updateAnswerState);');
    expect(script).toContain('answerForm.addEventListener("submit"');
    expect(script).toContain("submitSelectedAnswer();");
    expect(script).toContain("fetchJsonResult");
    expect(script).toContain("timingStatus");
    expect(script).toContain("renderQuestionState(result.body.questionState);");
    const submitBlock = script.slice(
      script.indexOf("async function submitSelectedAnswer()"),
      script.indexOf("answerForm.addEventListener"),
    );
    expect(submitBlock).not.toContain("loadQuestionState");
    expect(script).not.toContain('input.addEventListener("change", () =>');
    const changeListenerBlock = script.match(/for \(const input of answerInputs\) \{[\s\S]*?\n\}/u);
    expect(changeListenerBlock[0]).not.toContain("submitSelectedAnswer");
  });

  it("counts progress against queued questions only", async () => {
    const bank = `# 自己理解質問バンク

## 未回答キュー

| id | status | domain | theme | coverage_role | parent_id | axis | analysis_axis_id | agree_pole_id | disagree_pole_id | tags | trait_axis_id | agree_trait_pole_id | disagree_trait_pole_id | trait_source | question_text | pole_a | pole_b | agree_meaning | disagree_meaning | question_intent | source_context | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | queued | personality_values | 意思決定 | trunk |  | uncertainty_basis | decision_basis | evidence_first | hypothesis_first | decision | conscientiousness | structured_persistent | adaptive_flexible | career_context | 不確実な場面では、まずログや実行結果を見て判断材料を増やしたい。 | 賛成 | 反対 | 事実を集めてから進む | 仮説を置いて進む | intent | context | 2026-06-24 |
| SQ-20260624-002 | queued | personality_values | 成長環境 | trunk |  | growth_environment | growth_condition | dense_feedback | self_directed_trial | growth | conscientiousness | structured_persistent | adaptive_flexible | career_context | 成長できる環境として、強い人から深く問われ、判断の甘さをその場で見つけられる環境に惹かれる。 | 賛成 | 反対 | 強く問われる方が伸びる | 自分で試す方が伸びる | intent | context | 2026-06-24 |
| SQ-20260624-003 | retired | personality_values | 過去質問 | trunk |  | old_axis | decision_basis | evidence_first | hypothesis_first | decision | conscientiousness | structured_persistent | adaptive_flexible | career_context | 過去の質問も、今後は賛否尺度で扱う。 | 賛成 | 反対 | 事実を集めてから進む | 仮説を置いて進む | intent | context | 2026-06-24 |
`;
    const log = `# 自己理解質問ログ

## 回答ログ

| id | asked_at | domain | axis | pole_a | pole_b | answer | question_intent | source_context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | 2026-06-24 | personality_values | uncertainty_basis | 賛成 | 反対 | A1 | intent | context |
| SQ-20260624-003 | 2026-06-24 | personality_values | old_axis | 賛成 | 反対 | B1 | intent | context |
| SQ-19990101-001 | 1999-01-01 | personality_values | archived_axis | 賛成 | 反対 | N0 | intent | context |
`;
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: bank },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
      [QUESTION_LOG_PATH]: { sha: "log-sha", content: log },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
    });

    const response = await handler(new Request("https://capture.sota411.me/api/self-understanding/questions"), BASE_ENV);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.question.id).toBe("SQ-20260624-002");
    expect(body.progress).toEqual({
      answered: 1,
      total: 2,
    });
    expect(body.remaining.total).toBe(1);
  });

  it("writes an answer through POST /api/self-understanding/answers", async () => {
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: QUESTION_BANK_MARKDOWN },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
      updateVaultFile: store.updateVaultFile,
      now: () => new Date("2026-06-24T03:00:00.000Z"),
    });

    const response = await handler(
      jsonRequest("/api/self-understanding/answers", {
        questionId: "SQ-20260624-001",
        answer: "B1",
      }),
      BASE_ENV,
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body).toMatchObject({
      ok: true,
      questionId: "SQ-20260624-001",
      answer: "B1",
      commitSha: "commit-sha",
    });
    expect(body.questionState.question).toMatchObject({
      id: "SQ-20260624-002",
      axis: "growth_environment",
    });
    expect(body.questionState.progress).toEqual({
      answered: 1,
      total: 2,
    });
    expect(response.headers.get("Server-Timing")).toContain("github-write;dur=");
    const content = store.files.get(QUESTION_LOG_PATH).content;
    expect(content).toContain("SQ-20260624-001");
    expect(content).toContain("| 賛成 | 反対 | B1 |");
  });

  it("rejects answer payload fields beyond the closed scale", async () => {
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: QUESTION_BANK_MARKDOWN },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
      updateVaultFile: store.updateVaultFile,
      now: () => new Date("2026-06-24T03:00:00.000Z"),
    });

    const response = await handler(
      jsonRequest("/api/self-understanding/answers", {
        questionId: "SQ-20260624-001",
        answer: "B1",
        reason: "client should not add free text",
      }),
      BASE_ENV,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe("reason is not supported");
    expect(store.updateVaultFile).not.toHaveBeenCalled();
  });

  it("creates and returns a question generation job", async () => {
    const store = vaultStore();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
      updateVaultFile: store.updateVaultFile,
      now: () => new Date("2026-06-24T03:00:00.000Z"),
      createId: () => "abcdef123456",
    });

    const created = await handler(jsonRequest("/api/self-understanding/generation-jobs", {}), BASE_ENV);
    const createdBody = await created.json();
    const status = await handler(
      new Request(`https://capture.sota411.me/api/self-understanding/generation-jobs/${createdBody.jobId}`),
      BASE_ENV,
    );
    const statusBody = await status.json();

    expect(created.status).toBe(201);
    expect(createdBody).toMatchObject({
      ok: true,
      jobId: "QG-20260624-abcdef",
      status: "queued",
    });
    expect(store.files.get(GENERATION_JOBS_PATH).content).toContain("| QG-20260624-abcdef | queued |");
    expect(status.status).toBe(200);
    expect(statusBody.job).toMatchObject({
      id: "QG-20260624-abcdef",
      status: "queued",
    });
  });

  it("stores push notification subscriptions without leaking secrets to the browser", async () => {
    const store = vaultStore();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
      updateVaultFile: store.updateVaultFile,
      now: () => new Date("2026-06-24T03:00:00.000Z"),
    });

    const config = await handler(new Request("https://capture.sota411.me/api/notifications/config"), {
      ...BASE_ENV,
      VAPID_PUBLIC_KEY: "public-key",
      VAPID_PRIVATE_KEY: "private-key",
    });
    const configBody = await config.json();
    const response = await handler(
      jsonRequest("/api/notifications/subscriptions", {
        endpoint: "https://push.example/subscription/1",
        keys: {
          p256dh: "p256dh-key",
          auth: "auth-key",
        },
      }, { "User-Agent": "vitest-browser" }),
      BASE_ENV,
    );
    const body = await response.json();

    expect(configBody).toEqual({ publicKey: "public-key" });
    expect(JSON.stringify(configBody)).not.toContain("private-key");
    expect(response.status).toBe(201);
    expect(body).toMatchObject({ ok: true, commitSha: "commit-sha" });
    const subscriptionContent = store.files.get(NOTIFICATION_SUBSCRIPTIONS_PATH).content;
    expect(subscriptionContent).toContain("| id | created_at | endpoint | p256dh | auth | expiration_time | status |");
    expect(subscriptionContent).toContain("https://push.example/subscription/1");
    expect(subscriptionContent).toContain("| active |");
    expect(subscriptionContent).not.toContain("vitest-browser");
  });
});

describe("createHandler study flow", () => {
  it("keeps the study page protected by Cloudflare Access", async () => {
    const handler = createHandler();
    const response = await handler(new Request("https://capture.sota411.me/study"), ACCESS_ENV);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe("Missing Cloudflare Access token");
  });

  it("serves the study page with the shared navigation and choice controls", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/study"), BASE_ENV);
    const html = await response.text();
    const topbar = extractHeaderBlock(html, '<header class="self-topbar">');

    expect(response.status).toBe(200);
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials">');
    expect(html).toContain('<link rel="stylesheet" href="/assets/capture.css">');
    expect(html).toContain('<script type="module" src="/assets/study.js"></script>');
    expect(html).toContain('id="study-app"');
    expect(topbar).toContain('href="/"');
    expect(topbar).toContain('href="/self-understanding"');
    expect(topbar).toContain('href="/memos"');
    expect(topbar).toContain('href="/answers"');
    expect(topbar).toContain('href="/study" aria-current="page"');
    expect(html).toContain('id="study-deck-view"');
    expect(html).toContain('id="study-session-view"');
    expect(html).toContain('id="study-lesson-panel"');
    expect(html).toContain('id="study-example-panel"');
    expect(html).toContain('id="study-card-example-code"');
    expect(html).toContain('id="study-card-example-output"');
    expect(html).toContain('id="study-choice-panel"');
    expect(html).toContain('id="study-question-type"');
    expect(html).toContain('id="study-question"');
    expect(html).toContain('id="study-question-code"');
    expect(html).toContain('id="study-research-panel"');
    expect(html).toContain('id="study-research-list"');
    expect(html).toContain('id="study-choice-list"');
    expect(html.indexOf('id="study-choice-list"')).toBeLessThan(html.indexOf('id="study-research-panel"'));
    expect(html).toContain('id="study-result-panel"');
    expect(html).toContain('id="study-answer-docs-panel"');
    expect(html).toContain('id="study-answer-docs-list"');
    expect(html).toContain('role="status" aria-live="polite" aria-atomic="true"');
    expect(html).toContain("次の問題");
    expect(html).toContain("この問題をもう一度");
  });

  it("serves validated public study deck JSON", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study-decks.json"), BASE_ENV);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(body.decks.map((deck) => deck.id)).toEqual([
      "js-ts-methods",
      "git-linux-commands",
      "web-basics",
      "sql-grammar",
    ]);
    expect(body.decks).toEqual(STUDY_DECKS);
    expect(() => validateStudyDecks(body.decks)).not.toThrow();
    for (const deck of body.decks) {
      for (const card of deck.cards) {
        expect(card.docs.length).toBeGreaterThanOrEqual(1);
        for (const link of card.docs) {
          expect(link).toEqual({
            label: expect.any(String),
            url: expect.stringMatching(/^https:\/\//),
            source: expect.any(String),
          });
        }
        expect(card.questions.length).toBeGreaterThanOrEqual(2);
        for (const question of card.questions) {
          const correctChoice = question.choices.find((choice) => choice.correct);
          expect(correctChoice.text).not.toBe(question.explanation);
          for (const choice of question.choices) {
            expect(deck.cards.some((choiceCard) => choiceCard.id === choice.cardId)).toBe(true);
          }
        }
      }
    }
  });

  it("rejects study decks with invalid question definitions", () => {
    const deck = {
      id: "invalid-choices",
      title: "Invalid Choices",
      description: "Invalid question choices",
      version: 1,
      cards: [
        {
          id: "a",
          front: "Alpha",
          back: "Alpha back",
          docs: studyDocs("Alpha", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map"),
          questions: [
            studyQuestion("a-use", {
              choices: [
                { id: "a", text: "Alpha", correct: true },
                { id: "b", text: "Beta", correct: false },
                { id: "c", text: "Gamma", correct: false },
              ],
            }),
          ],
        },
      ],
    };
    const duplicateQuestionDeck = {
      id: "duplicate-question",
      title: "Duplicate Question",
      description: "Duplicate question",
      version: 1,
      cards: [
        {
          id: "a",
          front: "Alpha",
          back: "Alpha back",
          docs: studyDocs("Alpha", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map"),
          questions: [studyQuestion("same-id")],
        },
        {
          id: "b",
          front: "Beta",
          back: "Beta back",
          docs: studyDocs("Beta", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/filter"),
          questions: [studyQuestion("same-id")],
        },
      ],
    };
    const leakedAnswerDeck = {
      id: "leaked-answer",
      title: "Leaked Answer",
      description: "Leaked answer",
      version: 1,
      cards: [
        {
          id: "a",
          front: "Array.prototype.map",
          back: "Alpha back",
          docs: studyDocs("Array.prototype.map()", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map"),
          questions: [studyQuestion("a-use", {
            prompt: "Array.prototype.map を使う場面はどれ？",
            choices: [
              { id: "a", text: "Array.prototype.map", correct: true },
              { id: "b", text: "Array.prototype.filter", correct: false },
              { id: "c", text: "Array.prototype.reduce", correct: false },
              { id: "d", text: "Array.prototype.find", correct: false },
            ],
          })],
        },
      ],
    };

    expect(() => validateStudyDecks([deck])).toThrow("study question invalid-choices:a:a-use choices must contain exactly four choices");
    expect(() => validateStudyDecks([duplicateQuestionDeck])).toThrow("duplicate study question id: duplicate-question:same-id");
    expect(() => validateStudyDecks([leakedAnswerDeck])).toThrow("study question leaked-answer:a:a-use choose-api prompt must not contain the answer text");
  });

  it("rejects study decks with missing or unsafe documentation links", () => {
    const missingDocsDeck = {
      id: "missing-docs",
      title: "Missing Docs",
      description: "Missing docs",
      version: 1,
      cards: [
        {
          id: "a",
          front: "Alpha",
          back: "Alpha back",
          questions: [studyQuestion("a-use")],
        },
      ],
    };
    const httpDocsDeck = {
      id: "http-docs",
      title: "HTTP Docs",
      description: "HTTP docs",
      version: 1,
      cards: [
        {
          id: "a",
          front: "Alpha",
          back: "Alpha back",
          docs: studyDocs("Alpha", "http://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map"),
          questions: [studyQuestion("a-use")],
        },
      ],
    };
    const untrustedDocsDeck = {
      id: "untrusted-docs",
      title: "Untrusted Docs",
      description: "Untrusted docs",
      version: 1,
      cards: [
        {
          id: "a",
          front: "Alpha",
          back: "Alpha back",
          docs: studyDocs("Alpha", "https://example.com/docs/alpha"),
          questions: [studyQuestion("a-use")],
        },
      ],
    };

    expect(() => validateStudyDecks([missingDocsDeck])).toThrow("study card missing-docs:a docs must be a non-empty array");
    expect(() => validateStudyDecks([httpDocsDeck])).toThrow("study card http-docs:a doc Alpha url must use https");
    expect(() => validateStudyDecks([untrustedDocsDeck])).toThrow("study card untrusted-docs:a doc Alpha host is not allowed: example.com");
  });

  it("serves the study script as a parseable static asset", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();

    expect(response.status).toBe(200);
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain("capture-study");
    expect(script).toContain("scheduleReview");
    expect(script).toContain("buildQueue");
    expect(script).toContain("buildChoices");
    expect(script).toContain("studyQuestionKey");
    expect(script).toContain("splitStudyExample");
    expect(script).toContain("/assets/study-decks.json");
    expect(script).toContain("正解");
    expect(script).toContain("不正解");
    expect(script).toContain('navigator.serviceWorker.register("/service-worker.js")');
    expect(script).toContain("Service Worker の登録に失敗しました");
  });

  it("schedules review intervals with the simple SM-2 rules", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const { createDefaultReviewState, scheduleReview } = new Function(script + "; return { createDefaultReviewState, scheduleReview };")();
    const now = Date.parse("2026-07-05T00:00:00.000Z");
    const initial = createDefaultReviewState("js-ts-methods", "arr-map", "arr-map-use", "choose-api", now);

    const firstGood = scheduleReview(initial, "good", now);
    const secondGood = scheduleReview(firstGood, "good", now);
    const thirdGood = scheduleReview(secondGood, "good", now);
    const again = scheduleReview({ ...thirdGood, ease: 1.35 }, "again", now);

    expect(firstGood.repetition).toBe(1);
    expect(firstGood.cardKey).toBe("js-ts-methods:arr-map-use");
    expect(firstGood.questionId).toBe("arr-map-use");
    expect(firstGood.intervalDays).toBe(1);
    expect(firstGood.dueAt).toBe(now + 24 * 60 * 60 * 1000);
    expect(secondGood.repetition).toBe(2);
    expect(secondGood.intervalDays).toBe(3);
    expect(thirdGood.repetition).toBe(3);
    expect(thirdGood.intervalDays).toBe(8);
    expect(again.repetition).toBe(0);
    expect(again.ease).toBe(1.3);
    expect(again.intervalDays).toBe(0);
    expect(again.dueAt).toBe(now + 10 * 60 * 1000);
    expect(() => scheduleReview(initial, "hard", now)).toThrow("Unknown study grade: hard");
  });

  it("builds a study queue from due reviews and new questions", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const { buildQueue } = new Function(script + "; return { buildQueue };")();
    const now = Date.parse("2026-07-05T00:00:00.000Z");
    const decks = [sampleStudyDeck()];
    const reviews = [
      { cardKey: "sample:two-use", deckId: "sample", cardId: "two", questionId: "two-use", dueAt: now + 1000, intervalDays: 1 },
      { cardKey: "sample:one-output", deckId: "sample", cardId: "one", questionId: "one-output", dueAt: now - 1000, intervalDays: 1 },
      { cardKey: "sample:one", deckId: "sample", cardId: "one", dueAt: now - 1000, intervalDays: 1 },
    ];
    const queue = buildQueue(decks[0], reviews, now, 1);

    expect(queue.map((item) => item.question.id)).toEqual(["one-output", "one-use"]);
    expect(queue[0].review.cardKey).toBe("sample:one-output");
    expect(queue[1].review).toBe(null);
  });

  it("builds shuffled four-choice options from a study question", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const { buildChoices } = new Function(script + "; return { buildChoices };")();
    const question = sampleStudyDeck().cards[0].questions[0];
    const choices = buildChoices(question, 4, () => 0);

    expect(choices).toHaveLength(4);
    expect(choices.filter((choice) => choice.correct)).toHaveLength(1);
    expect(choices.map((choice) => choice.text)).toContain("[2]");
    expect(choices.map((choice) => choice.text)).not.toContain("Array.prototype.map");
    expect(choices.map((choice) => choice.id)).toEqual(expect.arrayContaining(["two-output", "three-output", "four-output"]));
    expect(new Set(choices.map((choice) => choice.text)).size).toBe(4);
  });

  it("splits inline example output from code", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const { splitStudyExample } = new Function(script + "; return { splitStudyExample };")();

    expect(splitStudyExample({ example: "[1, 2].map((n) => n * 2) // [2, 4]" })).toEqual({
      code: "[1, 2].map((n) => n * 2)",
      output: "[2, 4]",
    });
    expect(splitStudyExample({ example: "SELECT id FROM users;" })).toEqual({
      code: "SELECT id FROM users;",
      output: "",
    });
    expect(splitStudyExample({ example: "run()", exampleOutput: "done" })).toEqual({
      code: "run()",
      output: "done",
    });
  });

  it("runs the study browser flow and stores reviews locally only", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const decks = [sampleStudyDeck()];
    const result = await runStudyScript(script, decks, { randomValue: 0.99 });
    const deckList = result.document.getElementById("study-deck-list");
    const deckCard = deckList.children[0];
    const startButton = deckCard.children[3];

    vi.spyOn(Math, "random").mockReturnValue(0.99);
    await startButton.click();
    expect(result.document.getElementById("study-session-view").hidden).toBe(false);
    expect(result.document.getElementById("study-lesson-panel").hidden).toBe(true);
    expect(result.document.getElementById("study-card-front").textContent).toBe("");
    expect(result.document.getElementById("study-answer-panel").hidden).toBe(true);
    expect(result.document.getElementById("study-choice-panel").hidden).toBe(false);
    expect(result.document.getElementById("study-question-type").textContent).toBe("出力");
    expect(result.document.getElementById("study-question").textContent).toBe("このコードの出力はどれ？");
    expect(result.document.getElementById("study-question-code-block").hidden).toBe(false);
    expect(result.document.getElementById("study-question-code").textContent).toBe("[1].map((n) => n + 1)");
    expect(result.document.getElementById("study-research-panel").hidden).toBe(false);
    expect(result.document.getElementById("study-research-title").textContent).toBe("公式ドキュメント");
    expect(result.document.getElementById("study-research-list").children).toHaveLength(1);
    expect(result.document.getElementById("study-research-list").children[0].attributes.href).toBe(
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map",
    );
    expect(result.document.getElementById("study-research-list").children[0].attributes["aria-label"]).toBe(
      "Array.prototype.map() の公式ドキュメントを別タブで開く",
    );
    expect(result.document.getElementById("study-research-list").children[0].className).toBe("study-doc-link url-preview");
    const docLink = result.document.getElementById("study-research-list").children[0];
    expect(docLink.children[0].children.map((child) => child.textContent)).toEqual([
      "Array.prototype.map()",
      "MDN / developer.mozilla.org",
    ]);
    expect(docLink.children[1].textContent).toBe("W.");
    expect(result.document.getElementById("study-choice-list").children.map((child) => child.textContent)).toContain("[2]");
    expect(result.document.getElementById("study-choice-list").children.map((child) => child.textContent)).not.toContain("Array.prototype.map");
    expect(result.document.getElementById("study-card-back").textContent).toBe("");
    expect(result.document.getElementById("study-card-example-code").textContent).toBe("");
    expect(result.document.getElementById("study-answer-docs-panel").hidden).toBe(true);

    const correctChoice = result.document.getElementById("study-choice-list").children.find((child) => child.dataset.correct === "true");
    expect(correctChoice.textContent).toBe("[2]");
    await correctChoice.click();
    for (let index = 0; index < 8; index += 1) {
      await Promise.resolve();
    }

    expect(result.fetch).toHaveBeenCalledTimes(1);
    expect(result.fetch).toHaveBeenCalledWith("/assets/study-decks.json", { credentials: "same-origin" });
    expect(result.navigator.serviceWorker.register).toHaveBeenCalledWith("/service-worker.js");
    expect(result.indexedDB.dumpStore("reviews")).toMatchObject([{
      cardKey: "sample:one-output",
      deckId: "sample",
      cardId: "one",
      questionId: "one-output",
      questionType: "code-output",
      repetition: 1,
      intervalDays: 1,
    }]);
    expect(result.indexedDB.dumpStore("history")).toMatchObject([{
      cardKey: "sample:one-output",
      deckId: "sample",
      cardId: "one",
      questionId: "one-output",
      questionType: "code-output",
      grade: "good",
    }]);
    expect(result.document.getElementById("study-lesson-panel").hidden).toBe(false);
    expect(result.document.getElementById("study-answer-panel").hidden).toBe(false);
    expect(result.document.getElementById("study-card-front").textContent).toBe("Array.prototype.map");
    expect(result.document.getElementById("study-card-back").textContent).toBe("1 に 1 を足した値を配列に入れて返します。");
    expect(result.document.getElementById("study-example-panel").hidden).toBe(false);
    expect(result.document.getElementById("study-card-example-code").textContent).toBe("[1].map((n) => n + 1)");
    expect(result.document.getElementById("study-example-output-block").hidden).toBe(false);
    expect(result.document.getElementById("study-card-example-output").textContent).toBe("[2]");
    expect(result.document.getElementById("study-answer-docs-panel").hidden).toBe(false);
    expect(result.document.getElementById("study-answer-docs-list").children[0].attributes.href).toBe(
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map",
    );
    expect(result.document.getElementById("study-choice-list").children.every((child) => child.tagName === "span")).toBe(true);
    expect(result.document.getElementById("study-result-title").textContent).toBe("正解");
    expect(result.document.getElementById("study-next-card").hidden).toBe(false);
    expect(result.document.getElementById("study-repeat-card").hidden).toBe(false);
  });

  it("keeps output choices visible when a cached deck predates docs and card ids", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const result = await runStudyScript(script, [legacyCachedStudyDeck()], { randomValue: 0.99 });
    const startButton = result.document.getElementById("study-deck-list").children[0].children[3];

    vi.spyOn(Math, "random").mockReturnValue(0.99);
    await startButton.click();

    expect(result.document.getElementById("study-question-type").textContent).toBe("出力");
    expect(result.document.getElementById("study-question").textContent).toBe("このコードの出力はどれ？");
    expect(result.document.getElementById("study-choice-list").children.map((child) => child.textContent)).toEqual(expect.arrayContaining([
      "[2]",
      "2",
      "[1]",
      "undefined",
    ]));
    expect(result.document.getElementById("study-research-panel").hidden).toBe(true);
    expect(result.document.getElementById("study-status").textContent).toBe("");
  });

  it("stores a wrong choice as again and requeues the question inside the session", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const decks = [sampleStudyDeck()];
    const result = await runStudyScript(script, decks, { randomValue: 0.99 });
    const startButton = result.document.getElementById("study-deck-list").children[0].children[3];

    vi.spyOn(Math, "random").mockReturnValue(0.99);
    await startButton.click();
    const wrongChoice = result.document.getElementById("study-choice-list").children.find((child) => child.dataset.correct === "false");
    await wrongChoice.click();
    for (let index = 0; index < 8; index += 1) {
      await Promise.resolve();
    }

    const review = result.indexedDB.dumpStore("reviews")[0];
    expect(result.document.getElementById("study-result-title").textContent).toBe("不正解");
    expect(review.cardKey).toBe("sample:one-output");
    expect(review.questionId).toBe("one-output");
    expect(review.repetition).toBe(0);
    expect(review.intervalDays).toBe(0);
    expect(review.dueAt).toBe(review.lastReviewedAt + 10 * 60 * 1000);
    expect(result.indexedDB.dumpStore("history")).toMatchObject([{
      cardKey: "sample:one-output",
      deckId: "sample",
      cardId: "one",
      questionId: "one-output",
      grade: "again",
    }]);
    await result.document.getElementById("study-next-card").click();
    expect(result.document.getElementById("study-question").textContent).toBe("配列の件数は変えず、各要素を別の値に変換したい。どれを使う？");
    await answerCurrentStudyQuestion(result);
    expect(result.document.getElementById("study-question").textContent).toBe("条件に合う要素だけを残したい。どれを使う？");
    await answerCurrentStudyQuestion(result);
    expect(result.document.getElementById("study-question").textContent).toBe("合計のような単一の結果を作りたい。どれを使う？");
    await answerCurrentStudyQuestion(result);
    expect(result.document.getElementById("study-question").textContent).toBe("このコードの出力はどれ？");
  });

  it("moves to the next question after answering a choice", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const decks = [sampleStudyDeck()];
    const result = await runStudyScript(script, decks, { randomValue: 0.99 });
    const startButton = result.document.getElementById("study-deck-list").children[0].children[3];

    vi.spyOn(Math, "random").mockReturnValue(0.99);
    await startButton.click();
    const correctChoice = result.document.getElementById("study-choice-list").children.find((child) => child.dataset.correct === "true");
    await correctChoice.click();
    for (let index = 0; index < 8; index += 1) {
      await Promise.resolve();
    }
    await result.document.getElementById("study-next-card").click();

    expect(result.document.getElementById("study-summary").hidden).toBe(true);
    expect(result.document.getElementById("study-question").textContent).toBe("配列の件数は変えず、各要素を別の値に変換したい。どれを使う？");
    expect(result.document.getElementById("study-card-front").textContent).toBe("");
    expect(result.document.getElementById("study-result-panel").hidden).toBe(true);
    expect(result.document.getElementById("study-research-list").children).toHaveLength(4);
    expect(result.document.getElementById("study-research-list").children.map((child) => child.attributes.href)).toEqual(expect.arrayContaining([
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map",
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/filter",
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce",
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/find",
    ]));
  });

  it("repeats a question without advancing SRS a second time", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/study.js"), BASE_ENV);
    const script = await response.text();
    const result = await runStudyScript(script, [sampleStudyDeck()], { randomValue: 0.99 });
    const startButton = result.document.getElementById("study-deck-list").children[0].children[3];

    vi.spyOn(Math, "random").mockReturnValue(0.99);
    await startButton.click();
    const correctChoice = result.document.getElementById("study-choice-list").children.find((child) => child.dataset.correct === "true");
    await correctChoice.click();
    for (let index = 0; index < 8; index += 1) {
      await Promise.resolve();
    }
    await result.document.getElementById("study-repeat-card").click();
    const repeatedCorrectChoice = result.document.getElementById("study-choice-list").children.find((child) => child.dataset.correct === "true");
    await repeatedCorrectChoice.click();
    for (let index = 0; index < 8; index += 1) {
      await Promise.resolve();
    }

    expect(result.document.getElementById("study-result-detail").textContent).toBe("この練習では間隔を更新しません。");
    expect(result.indexedDB.dumpStore("reviews")).toMatchObject([{
      cardKey: "sample:one-output",
      repetition: 1,
      intervalDays: 1,
    }]);
    expect(result.indexedDB.dumpStore("history")).toHaveLength(1);
  });
});

describe("createHandler memo and answer insight views", () => {
  it("serves memo and answer pages with the shared four-way navigation", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const memos = await handler(new Request("https://capture.sota411.me/memos"), BASE_ENV);
    const answers = await handler(new Request("https://capture.sota411.me/answers"), BASE_ENV);
    const memosHtml = await memos.text();
    const answersHtml = await answers.text();
    const memoTopbar = extractHeaderBlock(memosHtml, '<header class="self-topbar">');
    const answersTopbar = extractHeaderBlock(answersHtml, '<header class="self-topbar">');

    expect(memos.status).toBe(200);
    expect(answers.status).toBe(200);
    expect(memoTopbar).toContain('href="/memos" aria-current="page"');
    expect(memoTopbar).toContain('href="/answers"');
    expect(memoTopbar).toContain('href="/study"');
    expect(answersTopbar).toContain('href="/memos"');
    expect(answersTopbar).toContain('href="/answers" aria-current="page"');
    expect(answersTopbar).toContain('href="/study"');
    expect(memosHtml).toContain("/assets/memos.js");
    expect(answersHtml).toContain("/assets/answers.js");
    expect(answersHtml).toContain("自己像の要約");
    expect(answersHtml).toContain("自己理解マップ");
    expect(answersHtml).toContain("回答スタイル");
    expect(answersHtml).toContain('id="cluster-list"');
    expect(answersHtml).toContain('id="summary-signal-list"');
    expect(answersHtml).toContain('id="trait-radar"');
  });

  it("serves the memo script with progressive loading and timing metrics", async () => {
    const handler = createHandler({ verifyAccessJwt: vi.fn().mockResolvedValue() });
    const response = await handler(new Request("https://capture.sota411.me/assets/memos.js"), BASE_ENV);
    const script = await response.text();

    expect(response.status).toBe(200);
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain("fetchJsonResult");
    expect(script).toContain("timingStatus");
    expect(script).toContain("renderList(Boolean(cursor));");
    expect(script).toContain('empty.textContent = searchingMore ? "条件に一致するメモを検索中..." : "条件に一致するメモはありません。";');
    expect(script).toContain("let detailLoadFailed = false;");
    expect(script).toContain('detailBody.textContent = detailLoadFailed');
    expect(script).toContain('"本文を読み込めませんでした。一覧に戻って再度開いてください。"');
    expect(script).toContain("detailPrimary.disabled = isUpdatingStatus || isDetailLoading || detailLoadFailed || !selectedDetail;");
    const detailBlock = script.slice(
      script.indexOf("async function openDetail(item)"),
      script.indexOf("function renderDetail()"),
    );
    expect(detailBlock).toContain('selectedDetail = { ...item, body: "" };');
    expect(detailBlock.indexOf("detailView.hidden = false;")).toBeLessThan(detailBlock.indexOf('fetchJsonResult("/api/captures/detail'));
    expect(detailBlock).toContain("detailLoadFailed = true;");
    expect(detailBlock).toContain("renderDetail();");
  });

  it("lists capture memos with status, target, and date filters", async () => {
    const store = vaultStore({
      [JOURNAL_CAPTURE_PATH]: { sha: "journal-sha", content: JOURNAL_CAPTURE_MARKDOWN },
      [KNOWLEDGE_CAPTURE_PATH]: { sha: "knowledge-sha", content: KNOWLEDGE_CAPTURE_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      listVaultFiles: store.listVaultFiles,
      readVaultFile: store.readVaultFile,
    });

    const response = await handler(
      new Request("https://capture.sota411.me/api/captures?status=inbox&target=journal&date_from=2026-06-25&date_to=2026-06-25"),
      BASE_ENV,
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Server-Timing")).toContain("github-tree;dur=");
    expect(response.headers.get("Server-Timing")).toContain("github-content;dur=");
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      path: JOURNAL_CAPTURE_PATH,
      target: "journal",
      status: "inbox",
      title: "意思決定は感覚よりもデータを重視する",
      kind: "メモ",
      date: "2026-06-25",
    });
    expect(body.items[0].excerpt).toContain("事実や数字を集めてから");
    expect(store.listVaultFiles).toHaveBeenCalledWith({
      env: BASE_ENV,
      roots: ["03_journal/inbox/", "04_knowledge/inbox/"],
    });
  });

  it("reads legacy capture files without type, target, captured_at, or source_url frontmatter", async () => {
    const store = vaultStore({
      [LEGACY_KNOWLEDGE_CAPTURE_PATH]: {
        sha: "legacy-knowledge-sha",
        content: LEGACY_KNOWLEDGE_CAPTURE_MARKDOWN,
      },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      listVaultFiles: store.listVaultFiles,
      readVaultFile: store.readVaultFile,
    });

    const list = await handler(new Request("https://capture.sota411.me/api/captures?target=knowledge"), BASE_ENV);
    const listBody = await list.json();
    const detail = await handler(
      new Request(`https://capture.sota411.me/api/captures/detail?path=${encodeURIComponent(LEGACY_KNOWLEDGE_CAPTURE_PATH)}`),
      BASE_ENV,
    );
    const detailBody = await detail.json();

    expect(list.status).toBe(200);
    expect(listBody.items).toHaveLength(1);
    expect(listBody.items[0]).toMatchObject({
      path: LEGACY_KNOWLEDGE_CAPTURE_PATH,
      target: "knowledge",
      status: "inbox",
      capturedAt: "2026-06-19T16:46:56.125Z",
      sourceUrl: "https://x.com/Syuiro_2/status/2067888881572397430",
      sourceHost: "x.com",
      kind: "URL",
    });
    expect(detail.status).toBe(200);
    expect(detail.headers.get("Server-Timing")).toContain("github-content;dur=");
    expect(detailBody.item.body).toContain("https://x.com/Syuiro_2/status/2067888881572397430");
    expect(detailBody.item.body).not.toContain("Source:");
  });

  it("paginates capture list reads to stay within the Worker subrequest budget", async () => {
    const initialFiles = {};
    for (let index = 1; index <= 45; index += 1) {
      const path = generatedCapturePath({ target: "journal", index });
      initialFiles[path] = {
        sha: `journal-sha-${index}`,
        content: generatedCaptureMarkdown({
          target: "journal",
          capturedAt: `2026-06-25T00:${String(index).padStart(2, "0")}:00.000Z`,
          title: `ジャーナルメモ ${index}`,
        }),
      };
    }
    const store = vaultStore(initialFiles);
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      listVaultFiles: store.listVaultFiles,
      readVaultFile: store.readVaultFile,
    });

    const firstPage = await handler(new Request("https://capture.sota411.me/api/captures"), BASE_ENV);
    const firstBody = await firstPage.json();
    const secondPage = await handler(new Request("https://capture.sota411.me/api/captures?cursor=40"), BASE_ENV);
    const secondBody = await secondPage.json();

    expect(firstPage.status).toBe(200);
    expect(firstBody.items).toHaveLength(40);
    expect(firstBody).toMatchObject({
      scanned: 40,
      nextCursor: "40",
      capped: true,
    });
    expect(secondPage.status).toBe(200);
    expect(secondBody.items).toHaveLength(5);
    expect(secondBody).toMatchObject({
      scanned: 5,
      nextCursor: "",
      capped: false,
    });
    expect(store.readVaultFile).toHaveBeenCalledTimes(45);
  });

  it("keeps status-filtered captures reachable across paginated pages", async () => {
    const initialFiles = {};
    for (let index = 1; index <= 40; index += 1) {
      const path = generatedCapturePath({ target: "journal", index: index + 40 });
      initialFiles[path] = {
        sha: `done-sha-${index}`,
        content: generatedCaptureMarkdown({
          target: "journal",
          status: "done",
          capturedAt: `2026-06-25T02:${String(index).padStart(2, "0")}:00.000Z`,
          title: `完了済みメモ ${index}`,
        }),
      };
    }
    for (let index = 1; index <= 5; index += 1) {
      const path = generatedCapturePath({ target: "journal", index });
      initialFiles[path] = {
        sha: `inbox-sha-${index}`,
        content: generatedCaptureMarkdown({
          target: "journal",
          status: "inbox",
          capturedAt: `2026-06-25T01:${String(index).padStart(2, "0")}:00.000Z`,
          title: `未完了メモ ${index}`,
        }),
      };
    }
    const store = vaultStore(initialFiles);
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      listVaultFiles: store.listVaultFiles,
      readVaultFile: store.readVaultFile,
    });

    const firstPage = await handler(new Request("https://capture.sota411.me/api/captures?status=inbox"), BASE_ENV);
    const firstBody = await firstPage.json();
    const secondPage = await handler(new Request("https://capture.sota411.me/api/captures?status=inbox&cursor=40"), BASE_ENV);
    const secondBody = await secondPage.json();

    expect(firstPage.status).toBe(200);
    expect(firstBody.items).toHaveLength(0);
    expect(firstBody).toMatchObject({
      scanned: 40,
      nextCursor: "40",
      capped: true,
    });
    expect(secondPage.status).toBe(200);
    expect(secondBody.items).toHaveLength(5);
    expect(secondBody.items.every((item) => item.status === "inbox")).toBe(true);
    expect(secondBody).toMatchObject({
      scanned: 5,
      nextCursor: "",
      capped: false,
    });
  });

  it("pre-filters capture paths before applying the per-request page limit", async () => {
    const initialFiles = {
      [JOURNAL_CAPTURE_PATH]: { sha: "journal-sha", content: JOURNAL_CAPTURE_MARKDOWN },
    };
    for (let index = 1; index <= 45; index += 1) {
      const path = generatedCapturePath({ target: "knowledge", index });
      initialFiles[path] = {
        sha: `knowledge-sha-${index}`,
        content: generatedCaptureMarkdown({
          target: "knowledge",
          status: "done",
          capturedAt: `2026-06-25T01:${String(index).padStart(2, "0")}:00.000Z`,
          title: `ナレッジメモ ${index}`,
          url: `https://example.com/${index}`,
        }),
      };
    }
    const store = vaultStore(initialFiles);
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      listVaultFiles: store.listVaultFiles,
      readVaultFile: store.readVaultFile,
    });

    const response = await handler(
      new Request("https://capture.sota411.me/api/captures?target=journal&date_from=2026-06-25&date_to=2026-06-25"),
      BASE_ENV,
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0].path).toBe(JOURNAL_CAPTURE_PATH);
    expect(body).toMatchObject({
      scanned: 1,
      nextCursor: "",
      capped: false,
    });
    expect(store.readVaultFile).toHaveBeenCalledTimes(1);
    expect(store.readVaultFile).toHaveBeenCalledWith({
      env: BASE_ENV,
      path: JOURNAL_CAPTURE_PATH,
    });
  });

  it("returns capture details and toggles completion status", async () => {
    const store = vaultStore({
      [JOURNAL_CAPTURE_PATH]: { sha: "journal-sha", content: JOURNAL_CAPTURE_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
      updateVaultFile: store.updateVaultFile,
    });

    const detail = await handler(
      new Request(`https://capture.sota411.me/api/captures/detail?path=${encodeURIComponent(JOURNAL_CAPTURE_PATH)}`),
      BASE_ENV,
    );
    const detailBody = await detail.json();
    const updated = await handler(
      jsonRequest("/api/captures/status", {
        path: JOURNAL_CAPTURE_PATH,
        status: "done",
      }),
      BASE_ENV,
    );
    const updatedBody = await updated.json();

    expect(detail.status).toBe(200);
    expect(detailBody.item.body).toContain("納得感が高い");
    expect(detailBody.item.body).not.toContain("# 意思決定");
    expect(updated.status).toBe(200);
    expect(updatedBody).toMatchObject({ ok: true, path: JOURNAL_CAPTURE_PATH, status: "done" });
    expect(store.files.get(JOURNAL_CAPTURE_PATH).content).toContain("status: done");
    expect(store.updateVaultFile).toHaveBeenCalledWith(expect.objectContaining({
      path: JOURNAL_CAPTURE_PATH,
      message: `capture: mark done ${JOURNAL_CAPTURE_PATH}`,
    }));
  });

  it("rejects invalid capture status updates", async () => {
    const store = vaultStore({
      [JOURNAL_CAPTURE_PATH]: { sha: "journal-sha", content: JOURNAL_CAPTURE_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
      updateVaultFile: store.updateVaultFile,
    });

    const badStatus = await handler(
      jsonRequest("/api/captures/status", {
        path: JOURNAL_CAPTURE_PATH,
        status: "archived",
      }),
      BASE_ENV,
    );
    const badPath = await handler(
      jsonRequest("/api/captures/status", {
        path: "00_self/identity/自己理解質問ログ.md",
        status: "done",
      }),
      BASE_ENV,
    );

    expect(badStatus.status).toBe(400);
    expect((await badStatus.json()).error).toBe("status is invalid");
    expect(badPath.status).toBe(400);
    expect((await badPath.json()).error).toBe("path is not a capture");
    expect(store.updateVaultFile).not.toHaveBeenCalled();
  });

  it("fails self-understanding insights when a question row has no analysis tags", async () => {
    const bank = `# 自己理解質問バンク

## 未回答キュー

| id | status | domain | theme | coverage_role | parent_id | axis | analysis_axis_id | agree_pole_id | disagree_pole_id | tags | trait_axis_id | agree_trait_pole_id | disagree_trait_pole_id | trait_source | question_text | pole_a | pole_b | agree_meaning | disagree_meaning | question_intent | source_context | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | queued | personality_values | 意思決定 | trunk |  | uncertainty_basis | decision_basis | evidence_first | hypothesis_first |  | conscientiousness | structured_persistent | adaptive_flexible | career_context | 不確実な場面では、まずログや実行結果を見て判断材料を増やしたい。 | 賛成 | 反対 | 事実を集めてから進む | 仮説を置いて進む | intent | context | 2026-06-24 |
`;
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: bank },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
    });

    const response = await handler(new Request("https://capture.sota411.me/api/self-understanding/insights"), BASE_ENV);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Question tags are required");
  });

  it("fails self-understanding insights when a question row has an unknown trait axis", async () => {
    const bank = `# 自己理解質問バンク

## 未回答キュー

| id | status | domain | theme | coverage_role | parent_id | axis | analysis_axis_id | agree_pole_id | disagree_pole_id | tags | trait_axis_id | agree_trait_pole_id | disagree_trait_pole_id | trait_source | question_text | pole_a | pole_b | agree_meaning | disagree_meaning | question_intent | source_context | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | queued | personality_values | 意思決定 | trunk |  | uncertainty_basis | decision_basis | evidence_first | hypothesis_first | decision | unknown_trait | structured_persistent | adaptive_flexible | career_context | 不確実な場面では、まずログや実行結果を見て判断材料を増やしたい。 | 賛成 | 反対 | 事実を集めてから進む | 仮説を置いて進む | intent | context | 2026-06-24 |
`;
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: bank },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
    });

    const response = await handler(new Request("https://capture.sota411.me/api/self-understanding/insights"), BASE_ENV);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("Question references an unknown trait axis");
  });

  it("dedupes unanswered trunk questions by analysis axis in insight summaries", async () => {
    const bank = `# 自己理解質問バンク

## 未回答キュー

| id | status | domain | theme | coverage_role | parent_id | axis | analysis_axis_id | agree_pole_id | disagree_pole_id | tags | trait_axis_id | agree_trait_pole_id | disagree_trait_pole_id | trait_source | question_text | pole_a | pole_b | agree_meaning | disagree_meaning | question_intent | source_context | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | queued | personality_values | 探索範囲 | trunk |  | scope_balance | career_breadth | breadth_first | depth_first | exploration | openness | curious_exploratory | practical_focused | career_context | 自己理解を進める時は、既存の強い傾向を深掘りするよりも、未探索の幹を増やしたい。 | 賛成 | 反対 | 選択肢を広げる | 強い傾向を深掘りする | intent | context | 2026-06-24 |
| SQ-20260624-002 | queued | personality_values | キャリア探索 | trunk |  | career_optionality | career_breadth | breadth_first | depth_first | exploration | openness | curious_exploratory | practical_focused | career_context | キャリア初期は、早く領域を絞るよりも、複数領域で実績を作りたい。 | 賛成 | 反対 | 選択肢を広げる | 強い傾向を深掘りする | intent | context | 2026-06-24 |
`;
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: bank },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
    });

    const response = await handler(new Request("https://capture.sota411.me/api/self-understanding/insights"), BASE_ENV);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.coverage.remainingTrunks).toEqual([
      expect.objectContaining({
        id: "career_breadth",
        label: "選択肢を広げるか、強い傾向を深掘りするか",
      }),
    ]);
    expect(body.summarySignals.remainingTrunks).toEqual([
      "選択肢を広げるか、強い傾向を深掘りするか",
    ]);
  });

  it("summarizes answer distribution, axis tendencies, and recent logs", async () => {
    const bank = `# 自己理解質問バンク

## 未回答キュー

| id | status | domain | theme | coverage_role | parent_id | axis | analysis_axis_id | agree_pole_id | disagree_pole_id | tags | trait_axis_id | agree_trait_pole_id | disagree_trait_pole_id | trait_source | question_text | pole_a | pole_b | agree_meaning | disagree_meaning | question_intent | source_context | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | queued | personality_values | 意思決定 | trunk |  | uncertainty_basis | decision_basis | evidence_first | hypothesis_first | decision | conscientiousness | structured_persistent | adaptive_flexible | career_context | 不確実な場面では、まずログや実行結果を見て判断材料を増やしたい。 | 賛成 | 反対 | 事実を集めてから進む | 仮説を置いて進む | intent | context | 2026-06-24 |
| SQ-20260624-002 | queued | personality_values | 成長環境 | trunk |  | growth_environment | growth_condition | dense_feedback | self_directed_trial | growth | conscientiousness | structured_persistent | adaptive_flexible | career_context | 成長できる環境として、強い人から深く問われ、判断の甘さをその場で見つけられる環境に惹かれる。 | 賛成 | 反対 | 強く問われる方が伸びる | 自分で試す方が伸びる | intent | context | 2026-06-24 |
| SQ-20260624-003 | queued | personality_values | 意思決定の深掘り | branch | SQ-20260624-001 | evidence_threshold | decision_basis | evidence_first | hypothesis_first | decision | conscientiousness | structured_persistent | adaptive_flexible | career_context | 後戻りしにくい判断では、期限を切るより追加検証を優先したい。 | 賛成 | 反対 | 事実を集めてから進む | 仮説を置いて進む | intent | context | 2026-06-24 |
`;
    const log = `# 自己理解質問ログ

## 回答ログ

| id | asked_at | domain | axis | pole_a | pole_b | answer | question_intent | source_context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260624-001 | 2026-06-24 | personality_values | uncertainty_basis | 賛成 | 反対 | A2 | intent | context |
| SQ-20260624-002 | 2026-06-25 | personality_values | growth_environment | 賛成 | 反対 | B1 | intent | context |
| SQ-20260624-003 | 2026-06-25 | personality_values | evidence_threshold | 賛成 | 反対 | B2 | intent | context |
| SQ-19990101-001 | 1999-01-01 | personality_values | old_axis | A | B | A2 | legacy | legacy_context |
`;
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: bank },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
      [QUESTION_LOG_PATH]: { sha: "log-sha", content: log },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
      now: () => new Date("2026-06-25T03:00:00.000Z"),
    });

    const response = await handler(new Request("https://capture.sota411.me/api/self-understanding/insights"), BASE_ENV);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.totals).toMatchObject({
      answered: 3,
      totalQuestions: 3,
      remaining: 0,
    });
    expect(body.distribution).toMatchObject({ A2: 1, A1: 0, N0: 0, B1: 1, B2: 1 });
    expect(body.axisSummaries).toEqual(expect.arrayContaining([
      expect.objectContaining({
        axis: "decision_basis",
        label: "事実を集めてから進むか、仮説を置いて進むか",
        direction: "条件で変わる",
        meaningCounts: { "事実を集めてから進む": 1, "仮説を置いて進む": 1 },
        evidenceIds: ["SQ-20260624-001", "SQ-20260624-003"],
      }),
      expect.objectContaining({
        axis: "growth_condition",
        label: "自分で試す方が伸びるか、強く問われる方が伸びるか",
        direction: "自分で試す方が伸びる寄り",
        meaningCounts: { "自分で試す方が伸びる": 1 },
        evidenceIds: ["SQ-20260624-002"],
      }),
    ]));
    expect(body.clusters).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: "decision_basis",
        label: "事実を集めてから進むか、仮説を置いて進むか",
        total: 2,
        direction: "条件で変わる",
        confidence: "検証中",
        meaningCounts: { "事実を集めてから進む": 1, "仮説を置いて進む": 1 },
        evidenceIds: ["SQ-20260624-001", "SQ-20260624-003"],
      }),
      expect.objectContaining({
        id: "growth_condition",
        label: "自分で試す方が伸びるか、強く問われる方が伸びるか",
        total: 1,
        direction: "自分で試す方が伸びる寄り",
        dominantMeaning: "自分で試す方が伸びる",
        confidence: "仮説",
      }),
    ]));
    expect(body.traitSummaries).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: "conscientiousness",
        label: "勤勉性・計画性",
        total: 3,
        direction: "動きながら柔軟に整える寄り",
        confidence: "輪郭あり",
        meaningCounts: {
          "計画的に詰めてやり切る": 1,
          "動きながら柔軟に整える": 2,
        },
        evidenceIds: ["SQ-20260624-001", "SQ-20260624-002", "SQ-20260624-003"],
      }),
    ]));
    expect(body.traitCoverage).toMatchObject({
      totalTraits: 4,
      answeredTraits: 1,
    });
    expect(body.coverage).toMatchObject({
      clusters: 2,
      multiAnswerClusters: 1,
      conditionalClusters: 1,
      singleAnswerClusters: 1,
    });
    expect(body.summarySignals.primary).toBe("事実を集めてから進むか、仮説を置いて進むか: 条件で変わる");
    expect(body.recentAnswers[0]).toMatchObject({
      id: "SQ-20260624-003",
      answerLabel: "強く反対",
      selectedMeaning: "仮説を置いて進む",
      questionText: "後戻りしにくい判断では、期限を切るより追加検証を優先したい。",
    });
    expect(body.recentAnswers.map((answer) => answer.id)).not.toContain("SQ-19990101-001");
    expect(body.tendencies.join("\n")).toContain("条件によって判断が変わっています");
    expect(body.tendencies.join("\n")).toContain("事実を集めてから進む");
    expect(body.tendencies.join("\n")).toContain("仮説を置いて進む");
    expect(body.updatedAt).toBe("2026/06/25 12:00");
  });

  it("clusters reversed parent and branch poles by selected semantic meaning", async () => {
    const bank = `# 自己理解質問バンク

## 未回答キュー

| id | status | domain | theme | coverage_role | parent_id | axis | analysis_axis_id | agree_pole_id | disagree_pole_id | tags | trait_axis_id | agree_trait_pole_id | disagree_trait_pole_id | trait_source | question_text | pole_a | pole_b | agree_meaning | disagree_meaning | question_intent | source_context | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260625-007 | queued | personality_values | 価値提供先 | trunk |  | value_recipient | impact_target | broad_impact | close_depth | impact,value_delivery | openness | curious_exploratory | practical_focused | career_context | 価値提供を考える時は、身近なユーザーの深い課題よりも、広い社会や業界に波及する課題を優先して向き合いたい。 | 賛成 | 反対 | 広く影響する課題を選ぶ | 深く理解できる相手を選ぶ | intent | context | 2026-06-25 |
| SQ-20260625-019 | queued | personality_values | 価値提供先の深掘り | branch | SQ-20260625-007 | value_recipient_specificity | impact_target | close_depth | broad_impact | impact,value_delivery | openness | practical_focused | curious_exploratory | career_context | 解像度高く課題を理解できる相手が身近にいるなら、社会や業界への波及性が小さくても、その相手の課題を優先して向き合いたい。 | 賛成 | 反対 | 深く理解できる相手を選ぶ | 広く影響する課題を選ぶ | intent | context | 2026-06-25 |
`;
    const log = `# 自己理解質問ログ

## 回答ログ

| id | asked_at | domain | axis | pole_a | pole_b | answer | question_intent | source_context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SQ-20260625-007 | 2026-06-25 | personality_values | value_recipient | 賛成 | 反対 | A2 | intent | context |
| SQ-20260625-019 | 2026-06-25 | personality_values | value_recipient_specificity | 賛成 | 反対 | B2 | intent | context |
`;
    const store = vaultStore({
      [QUESTION_BANK_PATH]: { sha: "bank-sha", content: bank },
      [ANALYSIS_AXIS_CATALOG_PATH]: { sha: "catalog-sha", content: ANALYSIS_CATALOG_MARKDOWN },
      [QUESTION_LOG_PATH]: { sha: "log-sha", content: log },
    });
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      readVaultFile: store.readVaultFile,
      now: () => new Date("2026-06-25T03:00:00.000Z"),
    });

    const response = await handler(new Request("https://capture.sota411.me/api/self-understanding/insights"), BASE_ENV);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.clusters).toEqual([
      expect.objectContaining({
        id: "impact_target",
        label: "広く影響する課題を選ぶか、深く理解できる相手を選ぶか",
        total: 2,
        direction: "広く影響する課題を選ぶ寄り",
        dominantMeaning: "広く影響する課題を選ぶ",
        averageScore: 2,
        scorePercent: 100,
        agreeMeaningLabel: "広く影響する課題を選ぶ",
        disagreeMeaningLabel: "深く理解できる相手を選ぶ",
        meaningCounts: { "広く影響する課題を選ぶ": 2 },
      }),
    ]);
    expect(body.coverage.conditionalClusters).toBe(0);
    expect(body.summarySignals.primary).toBe("広く影響する課題を選ぶか、深く理解できる相手を選ぶか: 広く影響する課題を選ぶ");
  });
});

describe("createHandler capture flow", () => {
  it("writes captures synchronously even when execution context is provided", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const waitUntil = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue("Example Post"),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "fixedid123",
    });

    const response = await handler(
      jsonRequest("/api/capture", {
        text: "memo",
        url: "https://example.com/post",
        target: "knowledge",
      }),
      BASE_ENV,
      { waitUntil },
    );
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result).toEqual({
      ok: true,
      path: "04_knowledge/inbox/2026/06/2026-06-15_記事_example-post_fixedi.md",
      title: "Example Post",
      target: "knowledge",
      source: "web",
      commitSha: "commit-sha",
    });
    expect(result).not.toHaveProperty("queued");
    expect(waitUntil).not.toHaveBeenCalled();
    expect(writeCapture).toHaveBeenCalledWith({
      env: BASE_ENV,
      path: "04_knowledge/inbox/2026/06/2026-06-15_記事_example-post_fixedi.md",
      content: expect.stringContaining('source_url: "https://example.com/post"'),
    });
    const content = writeCapture.mock.calls[0][0].content;
    expect(content).toContain("type: capture");
    expect(content).toContain("target: knowledge");
    expect(content).toContain("status: inbox");
    expect(content).toContain('source: "web"');
    expect(content).toContain('source_host: "example.com"');
    expect(content).toContain('title: "Example Post"');
    expect(content).toContain('title_short: "example-post"');
    expect(content).toContain("# Example Post");
  });

  it("uses route context to save android source and clears the cookie after success", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue("Android Post"),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "androidid",
      createNonce: () => "android-nonce",
    });
    const shareResponse = await handler(shareRequest({ url: "https://example.com/a" }), BASE_ENV);
    const routeCookie = cookieValue(shareResponse);

    const response = await handler(
      jsonRequest(
        "/api/capture",
        {
          text: "",
          url: "https://example.com/a",
          target: "knowledge",
          routeNonce: "android-nonce",
          source: "web",
        },
        { Cookie: `capture_route_context=${routeCookie}` },
      ),
      BASE_ENV,
    );
    const result = await response.json();
    const content = writeCapture.mock.calls[0][0].content;

    expect(response.status).toBe(201);
    expect(result.source).toBe("android");
    expect(content).toContain('source: "android"');
    expect(response.headers.get("set-cookie")).toContain("capture_route_context=;");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("treats missing or mismatched route nonce as stale web context", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue("Stale Post"),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "staleid",
      createNonce: () => "stale-nonce",
    });
    const shareResponse = await handler(shareRequest({ url: "https://example.com/a" }), BASE_ENV);
    const routeCookie = cookieValue(shareResponse);

    const response = await handler(
      jsonRequest(
        "/api/capture",
        {
          text: "",
          url: "https://example.com/a",
          target: "knowledge",
          routeNonce: "other-nonce",
        },
        { Cookie: `capture_route_context=${routeCookie}` },
      ),
      BASE_ENV,
    );
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result.source).toBe("web");
    expect(response.headers.get("set-cookie")).toContain("capture_route_context=;");
  });

  it("rejects tampered route context cookies without writing", async () => {
    const writeCapture = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      now: () => new Date("2026-06-15T00:00:00.000Z"),
    });
    const response = await handler(
      jsonRequest(
        "/api/capture",
        {
          text: "memo",
          target: "journal",
          routeNonce: "nonce",
        },
        { Cookie: "capture_route_context=tampered" },
      ),
      BASE_ENV,
    );
    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.error).toBe("Invalid route context");
    expect(writeCapture).not.toHaveBeenCalled();
  });

  it("rejects missing and invalid targets before writing", async () => {
    const writeCapture = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
    });

    const missing = await handler(jsonRequest("/api/capture", { text: "memo" }), BASE_ENV);
    const invalid = await handler(jsonRequest("/api/capture", { text: "memo", target: "later" }), BASE_ENV);

    expect(missing.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(writeCapture).not.toHaveBeenCalled();
  });

  it("rejects empty captures before writing", async () => {
    const writeCapture = vi.fn();
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
    });

    const blank = await handler(jsonRequest("/api/capture", { text: "   ", target: "journal" }), BASE_ENV);
    const titleOnly = await handler(jsonRequest("/api/capture", { title: "Title only", target: "knowledge" }), BASE_ENV);

    expect(blank.status).toBe(400);
    expect(titleOnly.status).toBe(400);
    expect(writeCapture).not.toHaveBeenCalled();
  });

  it("falls back from URL title fetch to shared title, text, and source host", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle: vi.fn().mockResolvedValue(""),
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => "fallback",
    });

    await handler(
      jsonRequest("/api/capture", {
        text: "",
        title: "Shared Title",
        url: "https://example.com/a",
        target: "knowledge",
      }),
      BASE_ENV,
    );
    await handler(
      jsonRequest("/api/capture", {
        text: "本文タイトル\nhttps://example.com/a",
        url: "https://example.com/a",
        target: "knowledge",
      }),
      BASE_ENV,
    );
    await handler(jsonRequest("/api/capture", { text: "", url: "https://example.com/a", target: "knowledge" }), BASE_ENV);

    expect(writeCapture.mock.calls[0][0].content).toContain('title: "Shared Title"');
    expect(writeCapture.mock.calls[1][0].content).toContain('title: "本文タイトル"');
    expect(writeCapture.mock.calls[2][0].content).toContain('title: "example.com"');
  });

  it("keeps ten sequential API-only captures within the local unit response-time target", async () => {
    const writeCapture = vi.fn().mockResolvedValue("commit-sha");
    const fetchUrlTitle = vi.fn().mockResolvedValue("Measured Post");
    let id = 0;
    const handler = createHandler({
      verifyAccessJwt: vi.fn().mockResolvedValue(),
      writeCapture,
      fetchUrlTitle,
      now: () => new Date("2026-06-15T00:00:00.000Z"),
      createId: () => `metric${String(id += 1).padStart(2, "0")}`,
    });
    const durations = [];

    for (let index = 0; index < 10; index += 1) {
      const startedAt = performance.now();
      const response = await handler(
        jsonRequest("/api/capture", {
          text: `memo ${index}`,
          url: `https://example.com/${index}`,
          target: "knowledge",
        }),
        BASE_ENV,
      );
      durations.push(performance.now() - startedAt);
      expect(response.status).toBe(201);
    }

    const averageMs = durations.reduce((sum, value) => sum + value, 0) / durations.length;
    const maxMs = Math.max(...durations);
    expect(writeCapture).toHaveBeenCalledTimes(10);
    expect(fetchUrlTitle).toHaveBeenCalledTimes(10);
    expect(averageMs).toBeLessThan(5000);
    expect(maxMs).toBeLessThan(10000);
  });
});

describe("resolveCaptureSource", () => {
  it("resolves web source without a route cookie", async () => {
    await expect(resolveCaptureSource(new Request("https://capture.sota411.me/"), BASE_ENV, "", new Date())).resolves.toEqual({
      source: "web",
      clearCookie: false,
    });
  });
});
