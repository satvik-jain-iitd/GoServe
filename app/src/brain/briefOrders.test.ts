import { test } from "node:test";
import assert from "node:assert/strict";
import { briefOrderLines } from "./briefOrders";
import type { OrderRow } from "./orderRow";

let n = 0;
const row = (o: Partial<OrderRow> = {}): OrderRow => ({
  orderId: `o-${++n}`, kitchenId: "k1", status: "delivered", synthetic: false, placedAt: "2026-12-10T07:00:00.000Z",
  promisedMin: 40, totalMin: 35, keptPromise: true, lateMin: 0,
  stages: { accept: null, cook: null, shelf: null, ride: null, door: null, total: 35 },
  itemCount: 1, billPaise: 10000, firstShownMin: null, lastShownMin: null, ...o,
});
const many = (k: number, o: Partial<OrderRow> = {}) => Array.from({ length: k }, () => row(o));

test("one line per kitchen with last week beside it", () => {
  const rows = [...many(36), ...many(4, { status: "cancelled" })];
  assert.deepEqual(briefOrderLines(rows, many(32), { k1: "HSR Test Kitchen" }), [
    { text: "HSR Test Kitchen: 40 orders (last week 32). 36 delivered, 4 cancelled.", mark: "ok" },
  ]);
});

test("more orders first; no name shows the id", () => {
  const got = briefOrderLines([...many(3), ...many(5, { kitchenId: "k2" })], [], { k1: "HSR Test Kitchen" });
  assert.deepEqual(got.map((l) => l.text), [
    "k2: 5 orders (last week 0). 5 delivered, 0 cancelled.",
    "HSR Test Kitchen: 3 orders (last week 0). 3 delivered, 0 cancelled.",
  ]);
  assert.equal(briefOrderLines(many(2), [], null)[0].text.startsWith("k1: 2 orders"), true);
});

test("synthetic rows are not counted", () => {
  const got = briefOrderLines([...many(40), ...many(10, { synthetic: true })], [...many(32), ...many(5, { synthetic: true })], { k1: "HSR Test Kitchen" });
  assert.equal(got[0].text, "HSR Test Kitchen: 40 orders (last week 32). 40 delivered, 0 cancelled.");
});

test("no order is a watch line", () => {
  assert.deepEqual(briefOrderLines([], [], null), [{ text: "No order came in.", mark: "watch" }]);
  assert.deepEqual(briefOrderLines(many(3, { synthetic: true }), [], null), [{ text: "No order came in.", mark: "watch" }]);
});

test("a failed read is a bad line, never a zero", () => {
  assert.deepEqual(briefOrderLines(null, [], null), [{ text: "Orders could not be read.", mark: "bad" }]);
  assert.equal(briefOrderLines(many(2), null, null)[0].text, "k1: 2 orders (last week not read). 2 delivered, 0 cancelled.");
});
