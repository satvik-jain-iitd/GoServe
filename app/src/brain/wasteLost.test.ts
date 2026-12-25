import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteLost } from "./wasteLost";
import type { WasteOrder } from "./wasteSold";

const thali = (qty: number) => [{ dishId: "d-thali", name: "Paneer Thali", qty }];
const o = (p: Partial<WasteOrder> = {}): WasteOrder => ({
  orderId: "o1", kitchenId: "k1", status: "cancelled", placedAt: "2026-12-03T13:00:00+05:30", deliveredAt: null,
  cookedAt: "2026-12-03T13:05:00+05:30", cancelledAt: "2026-12-03T13:20:00+05:30", cancelledBy: "customer", reasonCode: null,
  lines: thali(2), ...p,
});
const lost = (orders: WasteOrder[]) => wasteLost(orders, "k1", "2026-12-03", null);

test("a cooked order that was cancelled loses its plates", () => {
  assert.deepEqual(lost([o()]), [{ dishId: "d-thali", plates: 2, by: "customer", reason: "unknown" }]);
});

test("no cooking stamp loses nothing", () => {
  assert.deepEqual(lost([o({ cookedAt: null, placedAt: "2026-12-03T12:00:00+05:30", cancelledAt: "2026-12-03T12:02:00+05:30" })]), []);
});

test("a cancel before the cooking stamp loses nothing", () => {
  assert.deepEqual(lost([o({ cancelledAt: "2026-12-03T13:01:00+05:30" })]), []);
});

test("a refusal at the door keeps its code", () => {
  assert.deepEqual(lost([o({ cancelledBy: "rider", reasonCode: "refused_at_door" })]), [{ dishId: "d-thali", plates: 2, by: "rider", reason: "refused_at_door" }]);
});

test("no reason code is never guessed", () => {
  assert.deepEqual(lost([o({ cancelledBy: "admin" })]), [{ dishId: "d-thali", plates: 2, by: "admin", reason: "unknown" }]);
  assert.equal(lost([o({ cancelledBy: null })])[0].by, "unknown");
});

test("a delivered order, another kitchen or another day loses nothing", () => {
  assert.deepEqual(lost([o({ status: "delivered" }), o({ kitchenId: "k2" }), o({ placedAt: "2026-12-04T13:00:00+05:30" })]), []);
});

test("the same dish, by and reason add into one row, most plates first", () => {
  const rows = lost([o({ lines: [{ dishId: "d-dal", name: "Dal Tadka", qty: 1 }] }), o(), o({ lines: thali(1) })]);
  assert.deepEqual(rows, [
    { dishId: "d-thali", plates: 3, by: "customer", reason: "unknown" },
    { dishId: "d-dal", plates: 1, by: "customer", reason: "unknown" },
  ]);
});
