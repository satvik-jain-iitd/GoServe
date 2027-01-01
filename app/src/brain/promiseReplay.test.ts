import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMISE_PARAMS, type PromiseOrder } from "./promise.params";
import { promiseReplay } from "./promiseReplay";

const P = { ...PROMISE_PARAMS, minOrders: 1, version: "promise@0" };
const o = (orderId: string, placedAt: string, deliveredAt: string | null, status = "delivered"): PromiseOrder => ({ orderId, kitchenId: "k1", placedAt, deliveredAt, status });
const row = (rows: ReturnType<typeof promiseReplay>, id: string) => rows.find((r) => r.orderId === id);

test("a later delivery is not peeked at", () => {
  const rows = promiseReplay([o("o9", "2026-12-10T07:50:00.000Z", null, "placed"), o("p1", "2026-12-10T07:40:00.000Z", "2026-12-10T07:55:00.000Z")], P);
  assert.equal(row(rows, "o9")?.p80Version, "promise_p80_fallback@0");
});

test("30 orders give 30 rows", () => {
  const orders: PromiseOrder[] = [];
  for (let d = 8; d <= 10; d++) for (let i = 0; i < 10; i++) {
    const placed = Date.parse(`2026-12-${String(d).padStart(2, "0")}T13:00:00+05:30`) + i * 5 * 60_000;
    orders.push(o(`d${d}-${i}`, new Date(placed).toISOString(), new Date(placed + 30 * 60_000).toISOString()));
  }
  const rows = promiseReplay(orders, PROMISE_PARAMS);
  assert.equal(rows.length, 30);
  for (const r of rows) {
    assert.equal(r.fixedMin, 45);
    assert.equal(r.tookMin, 30);
    assert.equal(typeof r.p80Min, "number");
    assert.match(r.p80Version, /^promise_p80(_fallback)?@1$/);
  }
  assert.equal(promiseReplay([o("x", "2026-12-10T07:50:00.000Z", null, "placed")], P)[0].tookMin, null);
});

test("too old is not used", () => {
  const rows = promiseReplay([o("o9", "2026-12-10T07:50:00.000Z", null, "placed"), o("p1", "2026-11-25T07:40:00.000Z", "2026-11-25T08:10:00.000Z")], P);
  assert.equal(row(rows, "o9")?.p80Version, "promise_p80_fallback@0");
  const near = promiseReplay([o("o9", "2026-12-10T07:50:00.000Z", null, "placed"), o("p1", "2026-12-09T07:40:00.000Z", "2026-12-09T08:10:00.000Z")], P);
  assert.equal(row(near, "o9")?.p80Version, "promise_p80@0");
});

test("the same input gives the same rows", () => {
  const list = [o("b", "2026-12-10T07:50:00.000Z", null, "placed"), o("a", "2026-12-10T07:50:00.000Z", null, "placed"), o("c", "2026-12-09T07:40:00.000Z", "2026-12-09T08:10:00.000Z"), o("bad", "yesterday", null, "placed")];
  const first = promiseReplay(list, P);
  assert.deepEqual(first, promiseReplay(list, P));
  assert.deepEqual(first, promiseReplay([...list].reverse(), P));
  assert.deepEqual(first.map((r) => r.orderId), ["c", "a", "b"]);
});
