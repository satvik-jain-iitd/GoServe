// A2-S07: the rule that sorts typed stop words into a code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { reasonNormal, sortReasonWords } from "./reasonWords";
import { REASON_WORDS_PARAMS } from "./reasonWords.params";

const kitchen = (words: string) => sortReasonWords({ words, actor: "kitchen" }, REASON_WORDS_PARAMS);

test("paneer khatam is dish_finished", () => {
  assert.equal(kitchen("Sorry, paneer khatam ho gaya hai").chose.code, "dish_finished");
});

test("closing early is closing", () => {
  assert.equal(kitchen("We are closing early today.").chose.code, "closing");
});

test("Devanagari words sort too", () => {
  assert.equal(kitchen("बहुत ऑर्डर हैं, अभी नहीं ले सकते").chose.code, "too_busy");
});

test("two codes hit is unknown, never a guess", () => {
  assert.deepEqual(kitchen("Gas khatam ho gayi hai, sorry ji").chose, { code: "unknown", hits: ["dish_finished", "kitchen_problem"] });
});

test("no hit is unknown and the version is named", () => {
  assert.deepEqual(kitchen("ok ok ok ok ok ok ok ok"), { chose: { code: "unknown", hits: [] }, ruleVersion: "reason_words@1" });
});

test("only the actor's own list is used", () => {
  const P = { version: "reason_words@0", words: { no_rider: { en: ["rider"], hiLatn: [], hiDeva: [] } } };
  assert.equal(sortReasonWords({ words: "rider nahi aaya", actor: "kitchen" }, P).chose.code, "unknown");
  assert.equal(sortReasonWords({ words: "rider nahi aaya", actor: "admin" }, P).chose.code, "no_rider");
});

test("a keyword must match whole words, and the normal form keeps vowel signs", () => {
  assert.equal(kitchen("the gasket broke").chose.code, "unknown");
  assert.equal(reasonNormal("  Paneer—KHATAM!! "), "paneer khatam");
  assert.equal(reasonNormal("ख़त्म"), "ख़त्म");
});
