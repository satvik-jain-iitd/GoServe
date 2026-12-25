// 9-S08: a day-one band of orders per day for one place.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEXT_KITCHEN_PARAMS } from "./nextKitchen.params";
import { nextKitchenBand, type NextKitchenBandSeen } from "./nextKitchenBand";

const seen = (askers: number, lookedNotAsked: number): NextKitchenBandSeen => ({ now: "2026-12-11T04:30:00.000Z", place: "p1", askers, lookedNotAsked });

test("the worked example", () => {
  assert.deepEqual(nextKitchenBand(seen(20, 40), NEXT_KITCHEN_PARAMS), { chose: { people: 33.33, lo: 0.44, mid: 0.89, hi: 1.33, note: null }, ruleVersion: "next_kitchen@1" });
});

test("no demand", () => {
  assert.deepEqual(nextKitchenBand(seen(0, 0), NEXT_KITCHEN_PARAMS).chose, { people: 0, lo: 0, mid: 0, hi: 0, note: "no demand seen" });
});

test("too few to trust", () => {
  const c = nextKitchenBand(seen(3, 6), NEXT_KITCHEN_PARAMS).chose;
  assert.deepEqual([c.people, c.note], [5, "too few to trust"]);
});

test("the same input gives the same band", () => {
  assert.deepEqual(nextKitchenBand(seen(20, 40), NEXT_KITCHEN_PARAMS), nextKitchenBand(seen(20, 40), NEXT_KITCHEN_PARAMS));
});
