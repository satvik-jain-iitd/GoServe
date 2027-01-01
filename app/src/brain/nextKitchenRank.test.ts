// 9-S07: rank the candidate places.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { NextKitchenPlaceScore } from "./nextKitchenPlaceScore";
import { nextKitchenRank } from "./nextKitchenRank";

const pl = (name: string, score: number, rentPaise = 3000000): NextKitchenPlaceScore => ({ placeId: name, name, rentPaise, score, askers: 0, lookedNotAsked: 0, pins: [] });

test("the highest score is first", () => {
  const r = nextKitchenRank([pl("A", 10), pl("B", 14), pl("C", 6)]);
  assert.deepEqual(r.map((x) => [x.name, x.rank]), [["B", 1], ["A", 2], ["C", 3]]);
});

test("a tie goes to the cheaper rent per point", () => {
  assert.deepEqual(nextKitchenRank([pl("A", 10, 3000000), pl("B", 10, 2500000)]).map((x) => x.name), ["B", "A"]);
});

test("rent per point", () => {
  assert.equal(nextKitchenRank([pl("A", 10)])[0].rentPerPointPaise, 300000);
});

test("score 0 is last with no rent per point, and the input is not changed", () => {
  const input = [pl("Z", 0, 100), pl("A", 10)];
  const r = nextKitchenRank(input);
  assert.deepEqual(r.map((x) => [x.name, x.rank, x.rentPerPointPaise]), [["A", 1, 300000], ["Z", 2, null]]);
  assert.deepEqual(input.map((x) => x.name), ["Z", "A"]);
});
