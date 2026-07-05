import jsTsMethods from "./js-ts-methods.js";
import gitLinuxCommands from "./git-linux-commands.js";
import webBasics from "./web-basics.js";
import sqlGrammar from "./sql-grammar.js";
import { STUDY_QUESTION_TYPES } from "./study-question-helpers.js";

const ALLOWED_STUDY_DOC_HOSTS = new Set([
  "cheatsheetseries.owasp.org",
  "datatracker.ietf.org",
  "developer.mozilla.org",
  "git-scm.com",
  "man7.org",
  "owasp.org",
  "www.freedesktop.org",
  "www.gnu.org",
  "www.postgresql.org",
]);

export const STUDY_DECKS = [
  jsTsMethods,
  gitLinuxCommands,
  webBasics,
  sqlGrammar,
];

export function validateStudyDecks(decks) {
  if (!Array.isArray(decks)) {
    throw new Error("study decks must be an array");
  }
  if (!decks.length) {
    throw new Error("study decks must not be empty");
  }

  const deckIds = new Set();
  for (const deck of decks) {
    validateDeck(deck, deckIds);
  }
  return decks;
}

function validateDeck(deck, deckIds) {
  if (!deck || typeof deck !== "object" || Array.isArray(deck)) {
    throw new Error("study deck must be an object");
  }
  assertNonEmptyString(deck.id, "study deck id");
  assertNonEmptyString(deck.title, `study deck ${deck.id} title`);
  assertNonEmptyString(deck.description, `study deck ${deck.id} description`);
  if (!Number.isInteger(deck.version) || deck.version < 1) {
    throw new Error(`study deck ${deck.id} version must be a positive integer`);
  }
  if (deckIds.has(deck.id)) {
    throw new Error(`duplicate study deck id: ${deck.id}`);
  }
  deckIds.add(deck.id);
  if (!Array.isArray(deck.cards) || !deck.cards.length) {
    throw new Error(`study deck ${deck.id} cards must be a non-empty array`);
  }

  const cardIds = new Set();
  const questionIds = new Set();
  for (const card of deck.cards) {
    validateCard(deck.id, card, cardIds, questionIds);
  }
}

function validateCard(deckId, card, cardIds, questionIds) {
  if (!card || typeof card !== "object" || Array.isArray(card)) {
    throw new Error(`study deck ${deckId} card must be an object`);
  }
  assertNonEmptyString(card.id, `study deck ${deckId} card id`);
  assertNonEmptyString(card.front, `study card ${deckId}:${card.id} front`);
  assertNonEmptyString(card.back, `study card ${deckId}:${card.id} back`);
  if (cardIds.has(card.id)) {
    throw new Error(`duplicate study card id: ${deckId}:${card.id}`);
  }
  cardIds.add(card.id);
  if ("example" in card && typeof card.example !== "string") {
    throw new Error(`study card ${deckId}:${card.id} example must be a string`);
  }
  if ("exampleOutput" in card && typeof card.exampleOutput !== "string") {
    throw new Error(`study card ${deckId}:${card.id} exampleOutput must be a string`);
  }
  if ("quizPrompt" in card && typeof card.quizPrompt !== "string") {
    throw new Error(`study card ${deckId}:${card.id} quizPrompt must be a string`);
  }
  validateCardDocs(deckId, card);
  if ("tags" in card) {
    if (!Array.isArray(card.tags)) {
      throw new Error(`study card ${deckId}:${card.id} tags must be an array`);
    }
    for (const tag of card.tags) {
      assertNonEmptyString(tag, `study card ${deckId}:${card.id} tag`);
    }
  }
  if (!Array.isArray(card.questions) || !card.questions.length) {
    throw new Error(`study card ${deckId}:${card.id} questions must be a non-empty array`);
  }
  for (const question of card.questions) {
    validateQuestion(deckId, card, question, questionIds);
  }
}

function validateQuestion(deckId, card, question, questionIds) {
  if (!question || typeof question !== "object" || Array.isArray(question)) {
    throw new Error(`study card ${deckId}:${card.id} question must be an object`);
  }
  const label = `study question ${deckId}:${card.id}:${question.id}`;
  assertNonEmptyString(question.id, `study question ${deckId}:${card.id} id`);
  const questionKey = `${deckId}:${question.id}`;
  if (questionIds.has(questionKey)) {
    throw new Error(`duplicate study question id: ${questionKey}`);
  }
  questionIds.add(questionKey);
  assertNonEmptyString(question.type, `${label} type`);
  if (!STUDY_QUESTION_TYPES.has(question.type)) {
    throw new Error(`${label} type is unknown`);
  }
  assertNonEmptyString(question.prompt, `${label} prompt`);
  assertNonEmptyString(question.explanation, `${label} explanation`);
  if (question.type === "choose-api" && includesAnswerText(question.prompt, card.front)) {
    throw new Error(`${label} choose-api prompt must not contain the answer text`);
  }
  if ((question.type === "code-output" || question.type === "code-fill") && !("code" in question)) {
    throw new Error(`${label} code must be a non-empty string`);
  }
  if ("code" in question) {
    assertNonEmptyString(question.code, `${label} code`);
  }
  if (!Array.isArray(question.choices) || question.choices.length !== 4) {
    throw new Error(`${label} choices must contain exactly four choices`);
  }
  const choiceIds = new Set();
  const choiceTexts = new Set();
  let correctCount = 0;
  for (const choice of question.choices) {
    if (!choice || typeof choice !== "object" || Array.isArray(choice)) {
      throw new Error(`${label} choice must be an object`);
    }
    assertNonEmptyString(choice.id, `${label} choice id`);
    assertNonEmptyString(choice.text, `${label} choice text`);
    if (typeof choice.correct !== "boolean") {
      throw new Error(`${label} choice ${choice.id} correct must be a boolean`);
    }
    if ("cardId" in choice) {
      assertNonEmptyString(choice.cardId, `${label} choice ${choice.id} cardId`);
    }
    if (choiceIds.has(choice.id)) {
      throw new Error(`${label} choice id must be unique`);
    }
    if (choiceTexts.has(choice.text)) {
      throw new Error(`${label} choice text must be unique`);
    }
    choiceIds.add(choice.id);
    choiceTexts.add(choice.text);
    if (choice.correct) {
      correctCount += 1;
    }
  }
  if (correctCount !== 1) {
    throw new Error(`${label} choices must contain exactly one correct choice`);
  }
}

function validateCardDocs(deckId, card) {
  const label = `study card ${deckId}:${card.id}`;
  if (!Array.isArray(card.docs) || !card.docs.length) {
    throw new Error(`${label} docs must be a non-empty array`);
  }
  const urls = new Set();
  for (const link of card.docs) {
    if (!link || typeof link !== "object" || Array.isArray(link)) {
      throw new Error(`${label} doc must be an object`);
    }
    assertNonEmptyString(link.label, `${label} doc label`);
    assertNonEmptyString(link.url, `${label} doc ${link.label} url`);
    assertNonEmptyString(link.source, `${label} doc ${link.label} source`);
    const url = parseStudyDocUrl(link.url, `${label} doc ${link.label}`);
    if (urls.has(url.href)) {
      throw new Error(`${label} doc url must be unique: ${url.href}`);
    }
    urls.add(url.href);
  }
}

function parseStudyDocUrl(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch (error) {
    throw new Error(`${label} url must be a valid URL`);
  }
  if (url.protocol !== "https:") {
    throw new Error(`${label} url must use https`);
  }
  if (!ALLOWED_STUDY_DOC_HOSTS.has(url.hostname)) {
    throw new Error(`${label} host is not allowed: ${url.hostname}`);
  }
  return url;
}

function includesAnswerText(prompt, answer) {
  return prompt.toLocaleLowerCase("ja-JP").includes(answer.toLocaleLowerCase("ja-JP"));
}

function assertNonEmptyString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} must be a non-empty string`);
  }
}

validateStudyDecks(STUDY_DECKS);
