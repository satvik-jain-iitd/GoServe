import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeFixed } from "./readyTimeFixed";
import { READY_FIXED_PARAMS } from "./readyTime.params";
import type { ReadyTimeSeen } from "./readyTimeSeen";

const seen = (o: Partial<ReadyTimeSeen> = {}): ReadyTimeSeen => ({
  now: "2026-12-11T07:35:00.000Z", kitchenId: "hsr", orderId: "x1", hourIst: 13, weekday: 5, itemCount: 3, lineCount: 2, onStove: 0,
  fixedPrepMin: 15, median: { minutes: 12, from: "hour", n: 30 }, ...o,
});

test("the fixed rule adds the kitchen's minutes to the Accept time", () => {
  assert.deepEqual(readyTimeFixed(seen(), READY_FIXED_PARAMS).chose, { readyMin: 15, readyAt: "2026-12-11T07:50:00.000Z" });
});

test("the rule version is ready_fixed@1", () => {
  assert.equal(readyTimeFixed(seen(), READY_FIXED_PARAMS).ruleVersion, "ready_fixed@1");
});

test("the same record gives the same answer", () => {
  assert.deepEqual(readyTimeFixed(seen(), READY_FIXED_PARAMS), readyTimeFixed(seen(), READY_FIXED_PARAMS));
});

test("zero minutes is ready at Accept", () => {
  assert.equal(readyTimeFixed(seen({ fixedPrepMin: 0 }), READY_FIXED_PARAMS).chose.readyAt, "2026-12-11T07:35:00.000Z");
});
