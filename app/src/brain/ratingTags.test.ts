// A5-S01: one fixed list of problem tags for the food row and the rider row.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_TAGS, blameOf, isRatingTag, ratingTagsOf } from "./ratingTags";

test("the food row has 7 tags in order", () => {
  const food = ratingTagsOf("food");
  assert.deepEqual(food.map((t) => t.code), ["missing_item", "wrong_item", "spilled", "cold", "taste", "small_portion", "other"]);
  assert.deepEqual(food.map((t) => t.label), ["Something was missing", "Wrong dish", "Spilled or leaked", "Food was cold", "Did not taste right", "Too little food", "Other"]);
});

test("the rider row has 5 tags in order", () => {
  const rider = ratingTagsOf("rider");
  assert.deepEqual(rider.map((t) => t.code), ["late", "rude", "ignored_note", "hard_to_reach", "other"]);
  assert.deepEqual(rider.map((t) => t.label), ["Came late", "Was rude", "Did not follow my note", "Could not reach me", "Other"]);
});

test("each tag blames one side", () => {
  assert.equal(blameOf("missing_item"), "pack");
  assert.equal(blameOf("wrong_item"), "pack");
  assert.equal(blameOf("spilled"), "pack");
  assert.equal(blameOf("taste"), "food");
  assert.equal(blameOf("cold"), "food");
  assert.equal(blameOf("small_portion"), "food");
  assert.equal(blameOf("late"), "rider");
  assert.equal(blameOf("rude"), "rider");
  assert.equal(blameOf("other"), "unclear");
  assert.equal(blameOf("burnt"), null);
  assert.equal(blameOf("toString"), null);
});

test("the list has a version and no doubles", () => {
  assert.equal(RATING_TAGS.version, "rating_tags@1");
  assert.match(RATING_TAGS.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
  for (const row of [RATING_TAGS.food, RATING_TAGS.rider]) {
    const codes = row.map((t) => t.code);
    assert.equal(new Set(codes).size, codes.length);
    assert.ok(Object.isFrozen(row));
  }
  assert.ok(Object.isFrozen(RATING_TAGS));
  assert.ok(Object.isFrozen(RATING_TAGS.food[0]));
});

test("a tag must be on its own row", () => {
  assert.equal(isRatingTag("food", "cold"), true);
  assert.equal(isRatingTag("food", "late"), false);
  assert.equal(isRatingTag("rider", "other"), true);
  assert.equal(isRatingTag("rider", "cold"), false);
  assert.equal(isRatingTag("food", "burnt"), false);
});
