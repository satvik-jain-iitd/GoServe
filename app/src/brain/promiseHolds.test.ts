import { test } from "node:test";
import assert from "node:assert/strict";
import { promiseHolds } from "./promiseHolds";
import type { ShownLine } from "./shownLine";

// 13:00 India is 07:30Z
const l = (at: string, low: number | null, status: string, orderId = "o1"): ShownLine => ({ orderId, at: `2026-12-11T${at}:00.000Z`, status, low, high: null, floor: null, late: false, surface: "live" });

test("a number that went up is one rise at that step", () => {
  assert.deepEqual(promiseHolds([l("07:30", 30, "preparing"), l("07:40", 24, "preparing"), l("07:50", 26, "ready")]), [{ orderId: "o1", kind: "rise", status: "ready", at: "2026-12-11T07:50:00.000Z", byMin: 2 }]);
});

test("a number that went blank while open is one blank", () => {
  assert.deepEqual(promiseHolds([l("07:30", 30, "preparing"), l("07:35", null, "preparing")]), [{ orderId: "o1", kind: "blank", status: "preparing", at: "2026-12-11T07:35:00.000Z" }]);
});

test("a closed order or a first blank is not a hold", () => {
  assert.deepEqual(promiseHolds([l("07:30", 30, "preparing"), l("07:45", null, "delivered")]), []);
  assert.deepEqual(promiseHolds([l("07:30", 30, "preparing"), l("07:45", null, "cancelled")]), []);
  assert.deepEqual(promiseHolds([l("07:30", null, "placed"), l("07:35", 30, "preparing")]), []);
});

test("order does not matter: the same holds, sorted by order then time", () => {
  const o1 = [l("07:30", 30, "preparing"), l("07:40", 24, "preparing"), l("07:50", 26, "ready")];
  const o2 = [l("07:31", 20, "preparing", "o2"), l("07:36", null, "preparing", "o2")];
  const want = promiseHolds([...o1, ...o2]);
  assert.equal(want.length, 2);
  assert.deepEqual(promiseHolds([...o1].reverse()), promiseHolds(o1));
  assert.deepEqual(promiseHolds([o2[1], o1[2], o1[0], o2[0], o1[1]]), want);
  assert.deepEqual(want.map((h) => h.orderId), ["o1", "o2"]);
});
