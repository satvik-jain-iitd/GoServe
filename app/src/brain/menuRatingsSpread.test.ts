import { test } from "node:test";
import assert from "node:assert/strict";
import { menuRatingsSpread, type MenuRatingRow } from "./menuRatingsSpread";

const row = (foodScore: number, dishIds: string[], orderId = "o1"): MenuRatingRow =>
  ({ orderId, kitchenId: "k1", ratedAt: "2026-12-11T14:00:00+05:30", foodScore, comment: null, dishIds });

test("one score to each dish", () => {
  assert.deepEqual(menuRatingsSpread([row(2, ["veg-thali", "raita"])]).byDish, { "veg-thali": [2], raita: [2] });
});

test("the kitchen average is per order", () => {
  assert.equal(menuRatingsSpread([row(5, ["a"], "o1"), row(4, ["a", "b"], "o2"), row(2, [], "o3")]).kitchenAvg, 3.67);
});

test("a dish twice in one order counts once", () => {
  assert.deepEqual(menuRatingsSpread([row(4, ["raita", "raita"])]).byDish, { raita: [4] });
});

test("nothing is null", () => {
  assert.deepEqual(menuRatingsSpread([]), { byDish: {}, kitchenAvg: null });
});

test("a score outside 1 to 5 is left out of both", () => {
  assert.deepEqual(menuRatingsSpread([row(0, ["raita"]), row(6, ["raita"]), row(Number.NaN, ["raita"])]), { byDish: {}, kitchenAvg: null });
  assert.deepEqual(menuRatingsSpread([row(0, ["raita"]), row(5, ["dal"])]), { byDish: { dal: [5] }, kitchenAvg: 5 });
});
