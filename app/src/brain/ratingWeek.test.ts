import { test } from "node:test";
import assert from "node:assert/strict";
import { RATING_ASK_PARAMS, RATING_WEEK_PARAMS } from "./rating.params";
import { ratingWeekOf, type RatingWeekRow } from "./ratingWeek";

let n = 0;
const r = (x: Partial<RatingWeekRow> = {}): RatingWeekRow => ({ orderId: `o${n++}`, foodScore: null, riderScore: null, foodTags: [], riderTags: [], ...x });
const rep = (k: number, x: Partial<RatingWeekRow> = {}) => Array.from({ length: k }, () => r(x));
const week = (rows: RatingWeekRow[]) => ratingWeekOf(rows, RATING_ASK_PARAMS, RATING_WEEK_PARAMS);

test("the share of orders rated", () => {
  const w = week([...rep(12, { foodScore: 5 }), ...rep(28)]);
  assert.deepEqual([w.delivered, w.rated, w.ratedShare], [40, 12, 0.3]);
});

test("tag counts and the top tag", () => {
  const w = week([...rep(3, { foodScore: 2, foodTags: ["cold"] }), r({ foodScore: 2, foodTags: ["missing_item"] })]);
  assert.deepEqual(w.tagCounts, { cold: 3, missing_item: 1 });
  assert.equal(w.topTag, "cold");
  assert.equal(week([r({ foodScore: 2, foodTags: ["cold"] }), r({ foodScore: 2, foodTags: ["missing_item"] })]).topTag, "missing_item");
});

test("too few ratings gives no share", () => {
  const few = week(rep(9, { foodScore: 5 }));
  assert.deepEqual([few.rightShare, few.tooFew], [null, true]);
  const ten = week([...rep(7, { foodScore: 5 }), ...rep(3, { foodScore: 2 })]);
  assert.deepEqual([ten.rightShare, ten.tooFew], [0.7, false]);
  assert.equal(ten.labels.right, 7);
  assert.equal(ten.labels.low_no_reason, 3);
});

test("a rider tag never counts against the kitchen", () => {
  const w = week([r({ foodScore: 5, riderScore: 1, riderTags: ["late"] })]);
  assert.deepEqual(w.riderTagCounts, { late: 1 });
  assert.deepEqual(w.tagCounts, {});
});

test("no rows", () => {
  const w = week([]);
  assert.deepEqual([w.delivered, w.ratedShare, w.topTag, w.tooFew], [0, null, null, true]);
  assert.deepEqual(w.versions, ["rating_ask@1", "rating_week@1"]);
});
