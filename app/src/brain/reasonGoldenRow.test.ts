// A2-S27: a stop a person checked becomes a real golden row.
import { test } from "node:test";
import assert from "node:assert/strict";
import { goldenRowOfStop, reasonScriptOf } from "./reasonGoldenRow";
import type { StopLine } from "./stopLine";

const line = (o: Partial<StopLine> = {}): StopLine => ({ orderId: "o1", kitchenId: "k1", by: "kitchen", step: "placed", minutes: 3, code: "kitchen_problem",
  source: "owner", side: "kitchen", loss: { thali: "no", trip: false }, words: "bhaiya aaj gas nahi hai", ruleVersion: "reason_words@1", ...o });

test("an owner fix is a real row", () => {
  assert.deepEqual(goldenRowOfStop(line()), { words: "bhaiya aaj gas nahi hai", actor: "kitchen", code: "kitchen_problem", script: "hi-Latn", hard: false, madeUp: false });
});

test("digits never reach a row", () => {
  assert.equal(goldenRowOfStop(line({ source: "picked", code: "other", words: "call 9876543210" }))?.words, "call");
});

test("an unchecked line is no row", () => {
  for (const source of ["sorted", "fixed", "none"] as const) assert.equal(goldenRowOfStop(line({ source })), null, source);
  assert.equal(goldenRowOfStop(line({ words: null })), null);
  assert.equal(goldenRowOfStop(line({ words: "9876543210" })), null);
  assert.equal(goldenRowOfStop(line({ by: "system" })), null);
  assert.equal(goldenRowOfStop(line({ by: null })), null);
});

test("the script is guessed plainly", () => {
  assert.equal(reasonScriptOf("गैस खत्म है"), "hi-Deva");
  assert.equal(reasonScriptOf("We are closed today"), "en");
  assert.equal(reasonScriptOf("aaj band hai"), "hi-Latn");
});
