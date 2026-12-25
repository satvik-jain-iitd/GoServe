// 12-S07: the scorer for a sealed-bag guess. No camera and no model here: it only marks guesses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { packSealMark, packSealScoreOf, type PackBag, type PackSealChose } from "./packSeal";

const g = (bag: PackBag, confidence = 0.9): PackSealChose => ({ bag, confidence });

test("a sure right guess is right", () => {
  assert.equal(packSealMark("sealed", g("sealed")), "right");
});

test("a sure wrong guess is wrong", () => {
  assert.equal(packSealMark("open", g("sealed")), "wrong");
});

test("a guess under the floor is unsure, never right", () => {
  assert.equal(packSealMark("sealed", g("sealed", 0.4)), "unsure");
  assert.equal(packSealMark("sealed", null), "unsure");
  assert.equal(packSealMark("sealed", g("sealed", 0.6)), "right");
});

test("the set score is right over all rows", () => {
  const rows = [
    ...Array.from({ length: 17 }, () => ({ truth: "sealed" as PackBag, guess: g("sealed") })),
    ...Array.from({ length: 2 }, () => ({ truth: "open" as PackBag, guess: g("sealed") })),
    { truth: "no_bag" as PackBag, guess: null },
  ];
  assert.deepEqual(packSealScoreOf(rows), { rows: 20, right: 17, wrong: 2, unsure: 1, score: 0.85 });
});

test("an empty set has no score", () => {
  assert.deepEqual(packSealScoreOf([]), { rows: 0, right: 0, wrong: 0, unsure: 0, score: null });
});
