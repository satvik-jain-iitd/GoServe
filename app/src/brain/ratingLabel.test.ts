import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_ASK_PARAMS } from "./rating.params";
import { countedTags, ratingLabelOf, type RatingFacts } from "./ratingLabel";

const f = (x: Partial<RatingFacts> = {}): RatingFacts => ({ foodScore: null, riderScore: null, foodTags: [], riderTags: [], ...x });
const label = (x: Partial<RatingFacts>) => ratingLabelOf(f(x), RATING_ASK_PARAMS);

test("good stars and no tags is right", () => {
  assert.equal(label({ foodScore: 5, riderScore: 4 }), "right");
});

test("a pack tag wins over a food tag", () => {
  assert.equal(label({ foodScore: 2, foodTags: ["missing_item", "cold"] }), "pack_problem");
});

test("a food tag and a rider tag", () => {
  assert.equal(label({ foodScore: 3, foodTags: ["taste"] }), "food_problem");
  assert.equal(label({ foodScore: 5, riderScore: 1, riderTags: ["late"] }), "rider_problem");
});

test("no rating is unknown, a low score with no tag is low_no_reason", () => {
  assert.equal(label({}), "unknown");
  assert.equal(label({ foodScore: 2 }), "low_no_reason");
});

test("other alone and a stale tag", () => {
  assert.equal(label({ foodScore: 2, foodTags: ["other"] }), "low_no_reason");
  assert.equal(label({ foodScore: 5, foodTags: ["cold"] }), "right");
});

test("only tags on their own row, at a low score, are counted", () => {
  assert.deepEqual(countedTags(f({ foodScore: 2, foodTags: ["cold", "late", "nonsense"], riderScore: 5, riderTags: ["late"] }), RATING_ASK_PARAMS), { food: ["cold"], rider: [] });
});
