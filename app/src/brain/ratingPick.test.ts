import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_ASK_PARAMS as P } from "./rating.params";
import { checkTagPick } from "./ratingPick";

test("two food tags at 2 stars pass", () => {
  assert.deepEqual(checkTagPick("food", ["cold", "taste"], 2, P), { ok: true, tags: ["cold", "taste"] });
});

test("a rider tag on the food row is refused", () => {
  assert.deepEqual(checkTagPick("food", ["late"], 2, P), { ok: false, error: "wrong_row" });
});

test("a double tag is kept once", () => {
  assert.deepEqual(checkTagPick("food", ["cold", "cold"], 2, P), { ok: true, tags: ["cold"] });
});

test("four tags are too many", () => {
  assert.deepEqual(checkTagPick("food", ["missing_item", "cold", "taste", "spilled"], 2, P), { ok: false, error: "too_many" });
});

test("tags at a high score are refused", () => {
  assert.deepEqual(checkTagPick("food", ["cold"], 5, P), { ok: false, error: "score_too_high" });
  assert.deepEqual(checkTagPick("food", ["cold"], null, P), { ok: false, error: "score_too_high" });
  assert.deepEqual(checkTagPick("food", [], 5, P), { ok: true, tags: [] });
});
