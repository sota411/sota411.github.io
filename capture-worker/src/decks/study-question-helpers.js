export const STUDY_QUESTION_TYPES = new Set([
  "choose-api",
  "code-output",
  "code-fill",
  "behavior",
  "compare",
]);

const CHOICE_COUNT = 4;
const INLINE_OUTPUT_MARKER = " // ";

const STUDY_DOCS_BY_DECK = {
  "js-ts-methods": {
    "arr-map": mdnReference("Array.prototype.map()", "Web/JavaScript/Reference/Global_Objects/Array/map"),
    "arr-filter": mdnReference("Array.prototype.filter()", "Web/JavaScript/Reference/Global_Objects/Array/filter"),
    "arr-reduce": mdnReference("Array.prototype.reduce()", "Web/JavaScript/Reference/Global_Objects/Array/reduce"),
    "arr-find": mdnReference("Array.prototype.find()", "Web/JavaScript/Reference/Global_Objects/Array/find"),
    "arr-some": mdnReference("Array.prototype.some()", "Web/JavaScript/Reference/Global_Objects/Array/some"),
    "arr-every": mdnReference("Array.prototype.every()", "Web/JavaScript/Reference/Global_Objects/Array/every"),
    "arr-includes": mdnReference("Array.prototype.includes()", "Web/JavaScript/Reference/Global_Objects/Array/includes"),
    "arr-flatmap": mdnReference("Array.prototype.flatMap()", "Web/JavaScript/Reference/Global_Objects/Array/flatMap"),
    "arr-slice": mdnReference("Array.prototype.slice()", "Web/JavaScript/Reference/Global_Objects/Array/slice"),
    "arr-splice": mdnReference("Array.prototype.splice()", "Web/JavaScript/Reference/Global_Objects/Array/splice"),
    "arr-sort": mdnReference("Array.prototype.sort()", "Web/JavaScript/Reference/Global_Objects/Array/sort"),
    "arr-tosorted": mdnReference("Array.prototype.toSorted()", "Web/JavaScript/Reference/Global_Objects/Array/toSorted"),
    "obj-keys": mdnReference("Object.keys()", "Web/JavaScript/Reference/Global_Objects/Object/keys"),
    "obj-values": mdnReference("Object.values()", "Web/JavaScript/Reference/Global_Objects/Object/values"),
    "obj-entries": mdnReference("Object.entries()", "Web/JavaScript/Reference/Global_Objects/Object/entries"),
    "obj-fromentries": mdnReference("Object.fromEntries()", "Web/JavaScript/Reference/Global_Objects/Object/fromEntries"),
    "obj-assign": mdnReference("Object.assign()", "Web/JavaScript/Reference/Global_Objects/Object/assign"),
    "structured-clone": mdnReference("structuredClone()", "Web/API/Window/structuredClone"),
    "promise-all": mdnReference("Promise.all()", "Web/JavaScript/Reference/Global_Objects/Promise/all"),
    "promise-allsettled": mdnReference("Promise.allSettled()", "Web/JavaScript/Reference/Global_Objects/Promise/allSettled"),
    "promise-race": mdnReference("Promise.race()", "Web/JavaScript/Reference/Global_Objects/Promise/race"),
    "promise-any": mdnReference("Promise.any()", "Web/JavaScript/Reference/Global_Objects/Promise/any"),
    "async-await": mdnReference("async function", "Web/JavaScript/Reference/Statements/async_function"),
    "url": mdnReference("URL", "Web/API/URL"),
    "url-search-params": mdnReference("URLSearchParams", "Web/API/URLSearchParams"),
    "map": mdnReference("Map", "Web/JavaScript/Reference/Global_Objects/Map"),
    "set": mdnReference("Set", "Web/JavaScript/Reference/Global_Objects/Set"),
    "optional-chaining": mdnReference("Optional chaining", "Web/JavaScript/Reference/Operators/Optional_chaining"),
    "nullish-coalescing": mdnReference("Nullish coalescing", "Web/JavaScript/Reference/Operators/Nullish_coalescing"),
    "fetch-json": mdnReference("Using the Fetch API", "Web/API/Fetch_API/Using_Fetch"),
  },
  "git-linux-commands": {
    "git-status": gitReference("git status", "git-status"),
    "git-add-p": gitReference("git add", "git-add"),
    "git-diff-staged": gitReference("git diff", "git-diff"),
    "git-commit-amend": gitReference("git commit", "git-commit"),
    "git-log-graph": gitReference("git log", "git-log"),
    "git-switch-c": gitReference("git switch", "git-switch"),
    "git-restore": gitReference("git restore", "git-restore"),
    "git-stash-push-u": gitReference("git stash", "git-stash"),
    "git-stash-pop": gitReference("git stash", "git-stash"),
    "git-rebase-i": gitReference("git rebase", "git-rebase"),
    "git-rebase-abort": gitReference("git rebase", "git-rebase"),
    "git-cherry-pick": gitReference("git cherry-pick", "git-cherry-pick"),
    "git-reset-soft": gitReference("git reset", "git-reset"),
    "git-reset-mixed": gitReference("git reset", "git-reset"),
    "git-reset-hard": gitReference("git reset", "git-reset"),
    "git-revert": gitReference("git revert", "git-revert"),
    "git-fetch-prune": gitReference("git fetch", "git-fetch"),
    "pwd": gnuCoreutilsReference("pwd", "pwd-invocation.html"),
    "cd-dash": gnuBashReference("cd", "Bourne-Shell-Builtins.html"),
    "ls-la": gnuCoreutilsReference("ls", "ls-invocation.html"),
    "grep-r": man7Reference("grep", "grep.1.html"),
    "find-name": gnuFindutilsReference("find", "find.html"),
    "xargs": gnuFindutilsReference("xargs", "find.html#Invoking-xargs"),
    "pipe": gnuBashReference("Pipelines", "Pipelines.html"),
    "redirect": gnuBashReference("Redirections", "Redirections.html"),
    "tee": gnuCoreutilsReference("tee", "tee-invocation.html"),
    "chmod": gnuCoreutilsReference("chmod", "chmod-invocation.html"),
    "ps-aux": man7Reference("ps", "ps.1.html"),
    "kill": man7Reference("kill", "kill.1.html"),
    "journalctl-user": freedesktopReference("journalctl", "journalctl.html"),
    "du-sh": gnuCoreutilsReference("du", "du-invocation.html"),
    "df-h": gnuCoreutilsReference("df", "df-invocation.html"),
  },
  "web-basics": {
    "http-get": mdnReference("HTTP GET", "Web/HTTP/Reference/Methods/GET"),
    "http-post": mdnReference("HTTP POST", "Web/HTTP/Reference/Methods/POST"),
    "http-put": mdnReference("HTTP PUT", "Web/HTTP/Reference/Methods/PUT"),
    "http-patch": mdnReference("HTTP PATCH", "Web/HTTP/Reference/Methods/PATCH"),
    "status-200": mdnReference("200 OK", "Web/HTTP/Reference/Status/200"),
    "status-201": mdnReference("201 Created", "Web/HTTP/Reference/Status/201"),
    "status-204": mdnReference("204 No Content", "Web/HTTP/Reference/Status/204"),
    "status-301-302": [
      ...mdnReference("301 Moved Permanently", "Web/HTTP/Reference/Status/301"),
      ...mdnReference("302 Found", "Web/HTTP/Reference/Status/302"),
    ],
    "status-400": mdnReference("400 Bad Request", "Web/HTTP/Reference/Status/400"),
    "status-401": mdnReference("401 Unauthorized", "Web/HTTP/Reference/Status/401"),
    "status-403": mdnReference("403 Forbidden", "Web/HTTP/Reference/Status/403"),
    "status-404": mdnReference("404 Not Found", "Web/HTTP/Reference/Status/404"),
    "status-409": mdnReference("409 Conflict", "Web/HTTP/Reference/Status/409"),
    "status-429": mdnReference("429 Too Many Requests", "Web/HTTP/Reference/Status/429"),
    "status-500": mdnReference("500 Internal Server Error", "Web/HTTP/Reference/Status/500"),
    "cache-control": mdnReference("Cache-Control", "Web/HTTP/Reference/Headers/Cache-Control"),
    "etag": mdnReference("ETag", "Web/HTTP/Reference/Headers/ETag"),
    "cookie-httponly": mdnReference("Set-Cookie", "Web/HTTP/Reference/Headers/Set-Cookie"),
    "cookie-secure": mdnReference("Set-Cookie", "Web/HTTP/Reference/Headers/Set-Cookie"),
    "cookie-samesite": mdnReference("Set-Cookie", "Web/HTTP/Reference/Headers/Set-Cookie"),
    "cors": mdnReference("CORS", "Web/HTTP/Guides/CORS"),
    "cors-preflight": mdnReference("CORS preflight requests", "Web/HTTP/Guides/CORS#preflighted_requests"),
    "origin-vs-referer": [
      ...mdnReference("Origin header", "Web/HTTP/Reference/Headers/Origin"),
      ...mdnReference("Referer header", "Web/HTTP/Reference/Headers/Referer"),
    ],
    "csp": mdnReference("Content-Security-Policy", "Web/HTTP/Reference/Headers/Content-Security-Policy"),
    "csrf": owaspReference("CSRF", "www-community/attacks/csrf"),
    "xss": owaspReference("XSS", "www-community/attacks/xss/"),
    "session-vs-jwt": [
      ...owaspCheatSheetReference("Session Management", "Session_Management_Cheat_Sheet.html"),
      ...ietfReference("JSON Web Token", "rfc7519"),
    ],
    "oauth-code-flow": ietfReference("OAuth 2.0 Authorization Code Flow", "rfc6749#section-4.1"),
    "pkce": ietfReference("PKCE", "rfc7636"),
    "tls": ietfReference("TLS 1.3", "rfc8446"),
    "dns": ietfReference("DNS", "rfc1035"),
    "service-worker": mdnReference("Service Worker API", "Web/API/Service_Worker_API"),
    "indexeddb-vs-localstorage": [
      ...mdnReference("IndexedDB API", "Web/API/IndexedDB_API"),
      ...mdnReference("Window.localStorage", "Web/API/Window/localStorage"),
    ],
  },
  "sql-grammar": {
    "select": postgresqlReference("SELECT", "sql-select.html"),
    "where": postgresqlReference("WHERE", "queries-table-expressions.html#QUERIES-WHERE"),
    "order-by": postgresqlReference("ORDER BY", "queries-order.html"),
    "limit-offset": postgresqlReference("LIMIT and OFFSET", "queries-limit.html"),
    "inner-join": postgresqlReference("Joined tables", "queries-table-expressions.html#QUERIES-JOIN"),
    "left-join": postgresqlReference("Joined tables", "queries-table-expressions.html#QUERIES-JOIN"),
    "right-join": postgresqlReference("Joined tables", "queries-table-expressions.html#QUERIES-JOIN"),
    "full-outer-join": postgresqlReference("Joined tables", "queries-table-expressions.html#QUERIES-JOIN"),
    "cross-join": postgresqlReference("Joined tables", "queries-table-expressions.html#QUERIES-JOIN"),
    "group-by": postgresqlReference("GROUP BY", "queries-table-expressions.html#QUERIES-GROUP"),
    "having": postgresqlReference("HAVING", "queries-table-expressions.html#QUERIES-GROUP"),
    "count-sum-avg": postgresqlReference("Aggregate functions", "functions-aggregate.html"),
    "distinct": postgresqlReference("SELECT DISTINCT", "sql-select.html"),
    "subquery": postgresqlReference("Subquery expressions", "functions-subquery.html"),
    "cte": postgresqlReference("WITH queries", "queries-with.html"),
    "union": postgresqlReference("Combining queries", "queries-union.html"),
    "case": postgresqlReference("Conditional expressions", "functions-conditional.html"),
    "coalesce": postgresqlReference("COALESCE", "functions-conditional.html"),
    "null": postgresqlReference("Comparison functions", "functions-comparison.html"),
    "insert": postgresqlReference("INSERT", "sql-insert.html"),
    "update": postgresqlReference("UPDATE", "sql-update.html"),
    "delete": postgresqlReference("DELETE", "sql-delete.html"),
    "primary-key": postgresqlReference("Constraints", "ddl-constraints.html"),
    "foreign-key": postgresqlReference("Foreign keys", "ddl-constraints.html#DDL-CONSTRAINTS-FK"),
    "unique": postgresqlReference("Unique constraints", "ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS"),
    "index": postgresqlReference("Indexes", "indexes.html"),
    "composite-index": postgresqlReference("Multicolumn indexes", "indexes-multicolumn.html"),
    "explain": postgresqlReference("EXPLAIN", "sql-explain.html"),
    "transaction": postgresqlReference("Transactions", "tutorial-transactions.html"),
    "acid": postgresqlReference("Transactions", "tutorial-transactions.html"),
    "isolation": postgresqlReference("Transaction isolation", "transaction-iso.html"),
    "row-number": postgresqlReference("Window functions", "functions-window.html"),
  },
};

export function withGeneratedQuestions(deck) {
  if (!deck || typeof deck !== "object" || Array.isArray(deck)) {
    throw new Error("study deck must be an object");
  }
  if (!Array.isArray(deck.cards)) {
    throw new Error(`study deck ${deck.id} cards must be an array`);
  }
  const cardsWithDocs = deck.cards.map((card) => ({
    ...card,
    docs: docsForCard(deck.id, card),
  }));
  const cards = cardsWithDocs.map((card) => ({
    ...card,
    questions: buildQuestionsForCard(cardsWithDocs, card),
  }));
  return { ...deck, cards };
}

function docsForCard(deckId, card) {
  assertNonEmptyString(deckId, "study deck id");
  assertNonEmptyString(card.id, `study deck ${deckId} card id`);
  const deckDocs = STUDY_DOCS_BY_DECK[deckId];
  if (!deckDocs) {
    throw new Error(`study deck ${deckId} docs are missing`);
  }
  const docs = deckDocs[card.id];
  if (!docs) {
    throw new Error(`study card ${deckId}:${card.id} docs are missing`);
  }
  return docs;
}

function doc(label, url, source) {
  return [{ label, url, source }];
}

function mdnReference(label, path) {
  return doc(label, `https://developer.mozilla.org/en-US/docs/${path}`, "MDN");
}

function gitReference(label, page) {
  return doc(label, `https://git-scm.com/docs/${page}`, "git-scm");
}

function gnuCoreutilsReference(label, page) {
  return doc(label, `https://www.gnu.org/software/coreutils/manual/html_node/${page}`, "GNU Coreutils");
}

function gnuBashReference(label, page) {
  return doc(label, `https://www.gnu.org/software/bash/manual/html_node/${page}`, "GNU Bash");
}

function gnuFindutilsReference(label, page) {
  return doc(label, `https://www.gnu.org/software/findutils/manual/html_mono/${page}`, "GNU Findutils");
}

function man7Reference(label, page) {
  return doc(label, `https://man7.org/linux/man-pages/man1/${page}`, "man7.org");
}

function freedesktopReference(label, page) {
  return doc(label, `https://www.freedesktop.org/software/systemd/man/latest/${page}`, "freedesktop.org");
}

function owaspReference(label, path) {
  return doc(label, `https://owasp.org/${path}`, "OWASP");
}

function owaspCheatSheetReference(label, page) {
  return doc(label, `https://cheatsheetseries.owasp.org/cheatsheets/${page}`, "OWASP Cheat Sheet Series");
}

function ietfReference(label, page) {
  return doc(label, `https://datatracker.ietf.org/doc/html/${page}`, "IETF");
}

function postgresqlReference(label, page) {
  return doc(label, `https://www.postgresql.org/docs/current/${page}`, "PostgreSQL");
}

function buildQuestionsForCard(cards, card) {
  return [
    buildUseCaseQuestion(cards, card),
    buildAppliedQuestion(cards, card),
  ];
}

function buildUseCaseQuestion(cards, card) {
  assertNonEmptyString(card.quizPrompt, `study card ${card.id} quizPrompt`);
  return {
    id: `${card.id}-use`,
    type: "choose-api",
    prompt: card.quizPrompt,
    explanation: `${card.front}: ${card.back}`,
    choices: buildFrontChoices(cards, card),
  };
}

function buildAppliedQuestion(cards, card) {
  const example = splitStudyExample(card);
  if (example.code && example.output && outputChoicePool(cards).length >= CHOICE_COUNT) {
    return {
      id: `${card.id}-output`,
      type: "code-output",
      prompt: "このコードの出力はどれ？",
      code: example.code,
      explanation: `${card.front} はこの例で ${example.output} を返します。${card.back}`,
      choices: buildOutputChoices(cards, card, example.output),
    };
  }
  if (example.code) {
    return {
      id: `${card.id}-fill`,
      type: "code-fill",
      prompt: "次の例で、空欄に入る用語、句、またはコマンドはどれ？",
      code: blankExampleForCard(example.code, card),
      explanation: `${card.front}: ${card.back}`,
      choices: buildFrontChoices(cards, card),
    };
  }
  if (isComparisonCard(card)) {
    return {
      id: `${card.id}-compare`,
      type: "compare",
      prompt: `${card.front} について、正しい区別はどれ？`,
      explanation: card.back,
      choices: buildPromptChoices(cards, card, "compare"),
    };
  }
  return {
    id: `${card.id}-behavior`,
    type: "behavior",
    prompt: `${card.front} の挙動や注意点として正しいものはどれ？`,
    explanation: card.back,
    choices: buildPromptChoices(cards, card, "behavior"),
  };
}

export function splitStudyExample(card) {
  if (!card || typeof card !== "object" || !("example" in card) || !card.example) {
    return { code: "", output: "" };
  }
  let code = card.example;
  let output = "";
  if ("exampleOutput" in card && card.exampleOutput) {
    output = card.exampleOutput;
  } else {
    const outputIndex = code.lastIndexOf(INLINE_OUTPUT_MARKER);
    if (outputIndex !== -1) {
      output = code.slice(outputIndex + INLINE_OUTPUT_MARKER.length).trim();
      code = code.slice(0, outputIndex).trimEnd();
    }
  }
  return { code, output };
}

function buildFrontChoices(cards, targetCard) {
  return buildCardChoices(cards, targetCard, "front", (card) => card.front);
}

function buildPromptChoices(cards, targetCard, idSuffix) {
  return buildCardChoices(cards, targetCard, idSuffix, (card) => choicePromptForCard(card));
}

function buildCardChoices(cards, targetCard, idSuffix, textForCard) {
  const correctText = requiredChoiceText(textForCard(targetCard), `study card ${targetCard.id} choice`);
  const seen = new Set([correctText]);
  const choices = [];
  for (const candidate of orderedCandidates(cards, targetCard)) {
    const text = requiredChoiceText(textForCard(candidate), `study card ${candidate.id} choice`);
    if (seen.has(text)) {
      continue;
    }
    seen.add(text);
    choices.push({
      id: `${candidate.id}-${idSuffix}`,
      cardId: candidate.id,
      text,
      correct: false,
    });
    if (choices.length === CHOICE_COUNT - 1) {
      break;
    }
  }
  if (choices.length !== CHOICE_COUNT - 1) {
    throw new Error(`study card ${targetCard.id} must have enough unique question choices`);
  }
  choices.push({
    id: `${targetCard.id}-${idSuffix}`,
    cardId: targetCard.id,
    text: correctText,
    correct: true,
  });
  return choices;
}

function buildOutputChoices(cards, targetCard, correctOutput) {
  const seen = new Set([correctOutput]);
  const choices = [];
  for (const item of outputChoicePool(cards)) {
    if (item.cardId === targetCard.id || seen.has(item.text)) {
      continue;
    }
    seen.add(item.text);
    choices.push({
      id: item.id,
      cardId: item.cardId,
      text: item.text,
      correct: false,
    });
    if (choices.length === CHOICE_COUNT - 1) {
      break;
    }
  }
  if (choices.length !== CHOICE_COUNT - 1) {
    throw new Error(`study card ${targetCard.id} must have enough unique output choices`);
  }
  choices.push({
    id: `${targetCard.id}-output`,
    cardId: targetCard.id,
    text: correctOutput,
    correct: true,
  });
  return choices;
}

function choicePromptForCard(card) {
  assertNonEmptyString(card.quizPrompt, `study card ${card.id} quizPrompt`);
  return card.quizPrompt
    .replace(/。?どれを使う？$/u, "")
    .replace(/。?どのコマンドを使う？$/u, "")
    .replace(/。?どの句を使う？$/u, "")
    .replace(/。?どの status を返す？$/u, "")
    .trim();
}

function outputChoicePool(cards) {
  const pool = [];
  const seen = new Set();
  for (const card of cards) {
    const example = splitStudyExample(card);
    if (!example.output || seen.has(example.output)) {
      continue;
    }
    seen.add(example.output);
    pool.push({
      id: `${card.id}-output`,
      cardId: card.id,
      text: example.output,
    });
  }
  return pool;
}

function orderedCandidates(cards, targetCard) {
  const targetTags = new Set(Array.isArray(targetCard.tags) ? targetCard.tags : []);
  const sameTag = [];
  const other = [];
  for (const candidate of cards) {
    if (!candidate || candidate.id === targetCard.id) {
      continue;
    }
    if (sharesTag(targetTags, candidate.tags)) {
      sameTag.push(candidate);
    } else {
      other.push(candidate);
    }
  }
  return sameTag.concat(other);
}

function sharesTag(targetTags, candidateTags) {
  if (!targetTags.size || !Array.isArray(candidateTags)) {
    return false;
  }
  return candidateTags.some((tag) => targetTags.has(tag));
}

function blankExampleForCard(code, card) {
  const tokens = replacementTokens(card.front);
  for (const token of tokens) {
    if (code.includes(token)) {
      return code.replace(token, "____");
    }
  }
  return `____\n${code}`;
}

function replacementTokens(front) {
  const tokens = new Set([front]);
  const colonIndex = front.indexOf(":");
  if (colonIndex !== -1) {
    tokens.add(front.slice(0, colonIndex));
    tokens.add(front.slice(colonIndex + 1));
  }
  if (front.includes(".")) {
    tokens.add(front.slice(front.lastIndexOf(".") + 1));
  }
  for (const separator of [" / ", " と ", " and "]) {
    if (!front.includes(separator)) {
      continue;
    }
    for (const part of front.split(separator)) {
      tokens.add(part);
    }
  }
  return Array.from(tokens)
    .map((token) => token.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
}

function isComparisonCard(card) {
  return card.front.includes(" / ")
    || card.front.includes(" と ")
    || card.front.includes(" vs ")
    || card.id.includes("-vs-")
    || card.id.includes("301-302");
}

function requiredChoiceText(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return value;
}

function assertNonEmptyString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} must be a non-empty string`);
  }
}
