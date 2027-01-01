// A2-S10: golden set v0 for the reason sorter (made-up rows). The test lives in src/ because npm test does not reach src/golden/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { STOP_REASON_GOLDEN } from "./golden/stopReason.golden";
import { stopCodeFits, stopReasonsFor, type StopActor } from "./stopReason";

const PEOPLE: StopActor[] = ["customer", "kitchen", "admin", "rider"];
const DEVA = /[ऀ-ॿ]/;

test("every row is well formed", () => {
  assert.ok(STOP_REASON_GOLDEN.length >= 94);
  for (const r of STOP_REASON_GOLDEN) {
    assert.ok(r.code === "unknown" || stopCodeFits(r.code, r.actor), `${r.actor} ${r.code} ${r.words}`);
    assert.equal(r.madeUp, true, r.words);
    assert.ok(["en", "hi-Latn", "hi-Deva"].includes(r.script), r.words);
    assert.equal(typeof r.hard, "boolean");
    assert.ok(r.words.length > 0);
  }
});

test("every pickable code has 6 plain rows and junk has 10", () => {
  const codes = PEOPLE.flatMap((a) => stopReasonsFor(a).map((r) => r.code)).filter((c) => c !== "other");
  assert.equal(new Set(codes).size, 14);
  for (const c of codes) assert.ok(STOP_REASON_GOLDEN.filter((r) => r.code === c && !r.hard).length >= 6, c);
  assert.ok(STOP_REASON_GOLDEN.filter((r) => r.code === "unknown" && !r.hard).length >= 10);
});

test("each script has 30 rows", () => {
  for (const s of ["en", "hi-Latn", "hi-Deva"] as const) assert.ok(STOP_REASON_GOLDEN.filter((r) => r.script === s).length >= 30, s);
  for (const r of STOP_REASON_GOLDEN) assert.equal(DEVA.test(r.words), r.script === "hi-Deva", r.words);
});

test("no phone number", () => {
  for (const r of STOP_REASON_GOLDEN) assert.doesNotMatch(r.words, /\d{6,}/);
});

// A2-S29: the hard rows.
test("30 hard rows, 8 in each script", () => {
  const hard = STOP_REASON_GOLDEN.filter((r) => r.hard);
  assert.ok(hard.length >= 30, String(hard.length));
  for (const s of ["en", "hi-Latn", "hi-Deva"] as const) assert.ok(hard.filter((r) => r.script === s).length >= 8, s);
});

test("the gas row is there", () => {
  const gas = STOP_REASON_GOLDEN.find((r) => r.words === "Paneer hai, par gas khatam ho gayi" && r.actor === "kitchen");
  assert.deepEqual(gas, { words: "Paneer hai, par gas khatam ho gayi", actor: "kitchen", code: "kitchen_problem", script: "hi-Latn", hard: true, madeUp: true });
});

test("the set is whole", () => {
  assert.ok(STOP_REASON_GOLDEN.length >= 124, String(STOP_REASON_GOLDEN.length));
  for (const r of STOP_REASON_GOLDEN.filter((x) => x.hard)) {
    assert.equal(r.madeUp, true, r.words);
    assert.doesNotMatch(r.words, /\d{6,}/);
  }
});
