import { test } from "node:test";
import assert from "node:assert/strict";
import { readyTimeSeen, type ReadyTimeInput } from "./readyTimeSeen";
import { READY_TIME_PARAMS as P, type ReadyTimeOrder } from "./readyTime.params";

const NOW = "2026-12-11T07:35:00.000Z"; // 13:05 India time, a Friday
let n = 0;
const order = (acceptedAt: string, cookMin: number | null): ReadyTimeOrder => ({
  orderId: `o${++n}`, acceptedAt, readyAt: cookMin === null ? null : new Date(Date.parse(acceptedAt) + cookMin * 60_000).toISOString(), cancelledAt: null, itemCount: 1, lineCount: 1,
});
// 30 trusted orders in the 13:00 India hour on past days, middle cook time 12.
const hourHistory = Array.from({ length: 30 }, (_, i) => order(new Date(Date.parse(NOW) - (1 + (i % 13)) * 86_400_000).toISOString(), i < 15 ? 10 : 14));
const input = (o: Partial<ReadyTimeInput> = {}): ReadyTimeInput => ({ now: NOW, kitchenId: "hsr", orderId: "x1", itemCount: 3, lineCount: 2, fixedPrepMin: 15, history: [], ...o });

test("the India hour and weekday come from the Accept time", () => {
  const s = readyTimeSeen(input(), P);
  assert.equal(s?.now, NOW);
  assert.equal(s?.hourIst, 13);
  assert.equal(s?.weekday, 5);
});

test("the counts are kept as given", () => {
  const s = readyTimeSeen(input(), P);
  assert.equal(s?.itemCount, 3);
  assert.equal(s?.lineCount, 2);
});

test("orders on the stove are counted at the Accept moment", () => {
  const stove = [order("2026-12-11T07:30:00.000Z", null), order("2026-12-11T07:32:00.000Z", null)];
  assert.equal(readyTimeSeen(input({ history: stove }), P)?.onStove, 2);
});

test("the fixed minutes and the median are kept, and nothing personal", () => {
  const s = readyTimeSeen(input({ history: hourHistory }), P)!;
  assert.equal(s.fixedPrepMin, 15);
  assert.deepEqual(s.median, { minutes: 12, from: "hour", n: 30 });
  for (const k of ["name", "phone", "address", "lat", "lng", "history"]) assert.ok(!(k in s), k);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  assert.deepEqual(Object.keys(s).sort(), ["fixedPrepMin", "hourIst", "itemCount", "kitchenId", "lineCount", "median", "now", "onStove", "orderId", "weekday"]);
});

test("fixed minutes outside 0 to 180 make no guess", () => {
  assert.equal(readyTimeSeen(input({ fixedPrepMin: 200 }), P), null);
  assert.equal(readyTimeSeen(input({ fixedPrepMin: -1 }), P), null);
  assert.equal(readyTimeSeen(input({ fixedPrepMin: 180 }), P)?.fixedPrepMin, 180);
  assert.equal(readyTimeSeen(input({ fixedPrepMin: 0 }), P)?.fixedPrepMin, 0);
});
