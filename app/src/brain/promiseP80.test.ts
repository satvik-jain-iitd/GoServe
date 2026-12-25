import { test } from "node:test";
import assert from "node:assert/strict";
import { PARAMS_VERSION } from "./params";
import { PROMISE_PARAMS, type PromiseOrder } from "./promise.params";
import { promiseP80 } from "./promiseP80";
import { promiseP80Seen, type PromiseP80Seen } from "./promiseP80Seen";

const seen = (pastMin: number[]): PromiseP80Seen => ({ now: "2026-12-11T07:50:00.000Z", kitchenId: "k1", hourIst: 13, pastMin });
const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);

test("the promise is the 80th percentile, rounded up to 5", () => {
  assert.deepEqual(promiseP80(seen(range(21, 20)), PROMISE_PARAMS), {
    chose: { promisedMin: 40, promisedAt: "2026-12-11T08:30:00.000Z" }, ruleVersion: "promise_p80@1",
  });
});

test("too little history falls back to the fixed 45, and says so", () => {
  const r = promiseP80(seen(range(21, 19)), PROMISE_PARAMS);
  assert.deepEqual(r, { chose: { promisedMin: 45, promisedAt: "2026-12-11T08:35:00.000Z" }, ruleVersion: "promise_p80_fallback@1" });
  assert.match(r.ruleVersion, PARAMS_VERSION);
});

test("floor and cap hold", () => {
  assert.equal(promiseP80(seen(Array(20).fill(12)), PROMISE_PARAMS).chose.promisedMin, 25);
  assert.equal(promiseP80(seen(Array(20).fill(70)), PROMISE_PARAMS).chose.promisedMin, 60);
});

test("a cancelled past order is not counted", () => {
  const o = (i: number, status = "delivered"): PromiseOrder => ({
    orderId: `p${i}`, kitchenId: "k1", placedAt: "2026-12-10T07:35:00.000Z", deliveredAt: "2026-12-10T08:05:00.000Z", status,
  });
  const s = promiseP80Seen([...range(0, 20).map((i) => o(i)), o(99, "cancelled")], { now: "2026-12-11T07:50:00.000Z", kitchenId: "k1" }, PROMISE_PARAMS);
  assert.equal(s?.pastMin.length, 20);
  assert.equal(promiseP80(s as PromiseP80Seen, PROMISE_PARAMS).ruleVersion, "promise_p80@1");
});
