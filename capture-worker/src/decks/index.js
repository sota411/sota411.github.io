import jsTsMethods from "./js-ts-methods.js";
import gitLinuxCommands from "./git-linux-commands.js";
import webBasics from "./web-basics.js";
import sqlGrammar from "./sql-grammar.js";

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
  const cardFronts = new Set();
  for (const card of deck.cards) {
    validateCard(deck.id, card, cardIds);
    cardFronts.add(card.front);
  }
  if (cardFronts.size < 4) {
    throw new Error(`study deck ${deck.id} must include at least four unique card fronts`);
  }
}

function validateCard(deckId, card, cardIds) {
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
  assertNonEmptyString(card.quizPrompt, `study card ${deckId}:${card.id} quizPrompt`);
  if (card.quizPrompt.trim() === card.back.trim()) {
    throw new Error(`study card ${deckId}:${card.id} quizPrompt must not match back`);
  }
  if ("tags" in card) {
    if (!Array.isArray(card.tags)) {
      throw new Error(`study card ${deckId}:${card.id} tags must be an array`);
    }
    for (const tag of card.tags) {
      assertNonEmptyString(tag, `study card ${deckId}:${card.id} tag`);
    }
  }
}

function assertNonEmptyString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} must be a non-empty string`);
  }
}

validateStudyDecks(STUDY_DECKS);
