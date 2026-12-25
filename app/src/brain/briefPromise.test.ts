import { test } from "node:test";
import assert from "node:assert/strict";
import { briefPromiseLines } from "./briefPromise";
import { BRIEF_PARAMS } from "./brief.params";
import type { OrderRow } from "./orderRow";

let n = 0;
const row = (o: Partial<OrderRow> = {}): OrderRow => ({
  orderId: `o-${++n}`, kitchenId: "k1", status: "delivered", synthetic: false, placedAt: "2026-12-10T07:00:00.000Z",
  promisedMin: 40, totalMin: 35, keptPromise: true, lateMin: 0,
  stages: { accept: null, cook: null, shelf: null, ride: null, door: null, total: 35 },
  itemCount: 1, billPaise: 10000, firstShownMin: null, lastShownMin: null, ...o,
});
const many = (k: number, o: Partial<OrderRow> = {}) => Array.from({ length: k }, () => row(o));

test("kept share at or above keptWatch is ok", () => {
  assert.deepEqual(briefPromiseLines([...many(31), ...many(5, { keptPromise: false, lateMin: 8 })], BRIEF_PARAMS), [
    { text: "31 of 36 delivered on time (86%).", mark: "ok" },
  ]);
});

test("75% is watch", () => {
  const got = briefPromiseLines([...many(15), ...many(5, { keptPromise: false, lateMin: 8 })], BRIEF_PARAMS);
  assert.deepEqual(got, [{ text: "15 of 20 delivered on time (75%).", mark: "watch" }]);
});

test("60% is bad and names the latest", () => {
  const late = [...many(6, { keptPromise: false, lateMin: 5 }), row({ keptPromise: false, lateMin: 21.6 }), row({ keptPromise: false, lateMin: 3 })];
  assert.deepEqual(briefPromiseLines([...many(12), ...late], BRIEF_PARAMS), [
    { text: "12 of 20 delivered on time (60%). The latest was 22 minutes late.", mark: "bad" },
  ]);
});

test("no saved promise is bad", () => {
  assert.deepEqual(briefPromiseLines(many(10, { keptPromise: null, lateMin: null }), BRIEF_PARAMS), [
    { text: "Promise times were not saved.", mark: "bad" },
  ]);
});

test("no delivered row is no line", () => {
  assert.deepEqual(briefPromiseLines([], BRIEF_PARAMS), []);
  assert.deepEqual(briefPromiseLines(null, BRIEF_PARAMS), []);
  assert.deepEqual(briefPromiseLines([...many(3, { status: "cancelled" }), ...many(4, { synthetic: true })], BRIEF_PARAMS), []);
});
