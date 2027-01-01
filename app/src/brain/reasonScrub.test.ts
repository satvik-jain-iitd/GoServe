// A2-S28: take every digit out of typed words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { scrubReasonWords } from "./reasonScrub";

test("a phone number goes", () => {
  const out = scrubReasonWords("call 9876543210, paneer khatam");
  assert.equal(out, "call, paneer khatam");
  assert.doesNotMatch(out, /\d{6,}/);
});

test("Devanagari digits go too", () => {
  const out = scrubReasonWords("९८७६५४३२१० pe call karo");
  assert.equal(out, "pe call karo");
  assert.doesNotMatch(out, /[०-९]/);
});

test("no digit, no change", () => {
  assert.equal(scrubReasonWords("Gas khatam ho gayi"), "Gas khatam ho gayi");
});
