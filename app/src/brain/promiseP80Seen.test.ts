import { test } from "node:test";
import assert from "node:assert/strict";
import { PROMISE_PARAMS, type PromiseOrder } from "./promise.params";
import { promiseP80Seen } from "./promiseP80Seen";

const o = (x: Partial<PromiseOrder> = {}): PromiseOrder => ({
  orderId: "p1", kitchenId: "k1", placedAt: "2026-12-09T07:35:00.000Z", deliveredAt: "2026-12-09T08:10:00.000Z", status: "delivered", ...x,
});
const q = { now: "2026-12-10T07:50:00.000Z", kitchenId: "k1" };
const past = (orders: PromiseOrder[]) => promiseP80Seen(orders, q, PROMISE_PARAMS)?.pastMin;

test("an order delivered after the new one was placed is not seen", () => {
  assert.deepEqual(past([o({ placedAt: "2026-12-10T07:40:00.000Z", deliveredAt: "2026-12-10T07:55:00.000Z" })]), []);
});

test("a past order gives its door-to-door minutes", () => {
  assert.deepEqual(promiseP80Seen([o()], q, PROMISE_PARAMS), { now: q.now, kitchenId: "k1", hourIst: 13, pastMin: [35] });
});

test("too old, another hour or another kitchen is left out", () => {
  assert.deepEqual(past([o({ placedAt: "2026-11-25T07:35:00.000Z", deliveredAt: "2026-11-25T08:10:00.000Z" })]), []);
  assert.deepEqual(past([o({ placedAt: "2026-12-09T06:50:00.000Z" })]), []);
  assert.deepEqual(past([o({ kitchenId: "k2" })]), []);
});

test("a cancelled or open order is left out", () => {
  assert.deepEqual(past([o({ status: "cancelled" })]), []);
  assert.deepEqual(past([o({ deliveredAt: null })]), []);
});

test("the caller's list keeps its order, minutes are sorted, and a bad now gives null", () => {
  const list = [o({ orderId: "a", deliveredAt: "2026-12-09T08:20:00.000Z" }), o({ orderId: "b" })];
  const copy = structuredClone(list);
  assert.deepEqual(past(list), [35, 45]);
  assert.deepEqual(list, copy);
  assert.equal(promiseP80Seen(list, { ...q, now: "yesterday" }, PROMISE_PARAMS), null);
});
