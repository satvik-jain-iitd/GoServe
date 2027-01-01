// 11-S06: a fair food score for each dish, pulled to the kitchen average when ratings are few.
import { test } from "node:test";
import assert from "node:assert/strict";
import { menuFoodScoreOf } from "./menuScore";
import { MENU_PARAMS } from "./menu.params";

const P = { ...MENU_PARAMS, version: "menu_check@0" };

test("few ratings are pulled to the kitchen", () => {
  assert.deepEqual(menuFoodScoreOf([1, 1], 4.2, P), { score: 3.67, ratings: 2, badLines: [] });
});

test("many ratings keep their own weight", () => {
  assert.equal(menuFoodScoreOf(Array(40).fill(3), 4.2, P).score, 3.24);
});

test("no rating is the kitchen average", () => {
  assert.deepEqual(menuFoodScoreOf([], 4.2, P), { score: 4.2, ratings: 0, badLines: [] });
});

test("bad ratings are skipped and listed", () => {
  const r = menuFoodScoreOf([5, 0, 6, 2.5], 4.2, P);
  assert.equal(r.ratings, 1);
  assert.deepEqual(r.badLines, [0, 6, 2.5]);
  assert.equal(r.score, Math.round(((5 + 42) / 11) * 100) / 100);
});
