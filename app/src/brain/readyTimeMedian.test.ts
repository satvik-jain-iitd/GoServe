import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeMedian } from "./readyTimeMedian";
import { READY_TIME_PARAMS as P, type ReadyTimeOrder } from "./readyTime.params";

const AT = "2026-12-11T07:35:00.000Z"; // 13:05 India time
let n = 0;
/** An order accepted `daysBack` days before 11 Dec 2026 at that India time, Ready `cookMin` minutes later. */
const past = (daysBack: number, hhmmIst: string, cookMin: number): ReadyTimeOrder => {
  const acc = Date.parse(`2026-12-11T${hhmmIst}:00.000+05:30`) - daysBack * 86_400_000;
  return { orderId: `o${++n}`, acceptedAt: new Date(acc).toISOString(), readyAt: new Date(acc + cookMin * 60_000).toISOString(), cancelledAt: null, itemCount: 1, lineCount: 1 };
};
const many = (count: number, hhmm: string, cookMin: number, daysBack = 1) => Array.from({ length: count }, (_, i) => past(daysBack + (i % 13), hhmm, cookMin));

test("the hour median leaves out tap-throughs (web kitchen_prep_seconds)", () => {
  const orders = [...many(14, "13:10", 8), ...many(2, "13:40", 12), ...many(14, "13:20", 16), ...many(5, "13:30", 1 / 3)];
  assert.deepEqual(readyTimeMedian(orders, AT, P), { minutes: 12, from: "hour", n: 30 });
});

test("a thin hour falls back to the whole kitchen", () => {
  const orders = [...many(29, "13:10", 16), ...many(8, "09:00", 10), ...many(8, "20:00", 20)];
  assert.deepEqual(readyTimeMedian(orders, AT, P), { minutes: 16, from: "kitchen", n: 45 });
});

test("a thin kitchen falls back to the default", () => {
  assert.deepEqual(readyTimeMedian(many(10, "13:10", 12), AT, P), { minutes: 15, from: "default", n: 10 });
});

test("an order older than 14 days is not counted", () => {
  const orders = [...many(29, "13:10", 16), ...many(8, "09:00", 10), ...many(8, "20:00", 20)];
  assert.equal(readyTimeMedian(orders, AT, P).n, 45);
  orders[0] = past(15, "13:10", 16);
  assert.equal(readyTimeMedian(orders, AT, P).n, 44);
});

test("a Ready tap after the moment is not counted, and an even count takes the mean of the middle two", () => {
  const two = { ...P, minOrders: 2, version: "ready_median@0" };
  const later = past(0, "13:01", 20); // Ready at 13:21, after 13:05
  assert.deepEqual(readyTimeMedian([past(1, "13:10", 10), past(2, "13:10", 14), later], AT, two), { minutes: 12, from: "hour", n: 2 });
});
