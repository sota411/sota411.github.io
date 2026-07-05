export const STUDY_QUESTION_TYPES = new Set([
  "choose-api",
  "code-output",
  "code-fill",
  "behavior",
  "compare",
]);

const CHOICE_COUNT = 4;
const INLINE_OUTPUT_MARKER = " // ";

export function withGeneratedQuestions(deck) {
  if (!deck || typeof deck !== "object" || Array.isArray(deck)) {
    throw new Error("study deck must be an object");
  }
  if (!Array.isArray(deck.cards)) {
    throw new Error(`study deck ${deck.id} cards must be an array`);
  }
  const cards = deck.cards.map((card) => ({
    ...card,
    questions: buildQuestionsForCard(deck.cards, card),
  }));
  return { ...deck, cards };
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
