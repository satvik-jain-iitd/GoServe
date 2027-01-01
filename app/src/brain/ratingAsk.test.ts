import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_ASK_PARAMS } from "./rating.params";
import { tagsToAsk } from "./ratingAsk";
import { ratingTagsOf } from "./ratingTags";

test("a low food score shows the 7 food tags", () => {
  assert.deepEqual(tagsToAsk("food", 2, RATING_ASK_PARAMS), ratingTagsOf("food"));
  assert.equal(tagsToAsk("food", 2, RATING_ASK_PARAMS).length, 7);
});

test("a high food score shows none", () => {
  assert.deepEqual(tagsToAsk("food", 4, RATING_ASK_PARAMS), []);
});

test("a rider score of 3 shows the 5 rider tags", () => {
  assert.equal(tagsToAsk("rider", 3, RATING_ASK_PARAMS).length, 5);
});

test("the line comes from params", () => {
  assert.deepEqual(tagsToAsk("food", 3, { ...RATING_ASK_PARAMS, version: "rating_ask@0", askTagsAtOrBelow: 2 }), []);
});

test("no score shows none", () => {
  assert.deepEqual(tagsToAsk("food", null, RATING_ASK_PARAMS), []);
});
