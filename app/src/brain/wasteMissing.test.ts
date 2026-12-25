import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteMissingDays } from "./wasteMissing";
import type { WasteLine } from "./wasteLine";
import type { WasteOrder } from "./wasteSold";

const o = (day: string, p: Partial<WasteOrder> = {}): WasteOrder => ({
  orderId: `o-${day}`, kitchenId: "k1", status: "delivered", placedAt: `${day}T13:00:00+05:30`, deliveredAt: `${day}T13:40:00+05:30`,
  cookedAt: null, cancelledAt: null, cancelledBy: null, reasonCode: null, lines: [{ dishId: "d-dal", name: "Dal Tadka", qty: 1 }], ...p,
});
const line = (day: string, dishId = "d-dal", kitchenId = "k1"): WasteLine => ({ kitchenId, day, slot: "day", dishId, dishName: "x", cooked: 10, left: 0, went: null });
const sales = [o("2026-12-01"), o("2026-12-02"), o("2026-12-03")];

test("a day with sales and no count is missing", () => {
  assert.deepEqual(wasteMissingDays(sales, [line("2026-12-01"), line("2026-12-03")], "k1", "2026-12-01", "2026-12-03", null), ["2026-12-02"]);
});

test("a day with no sales is not missing", () => {
  assert.deepEqual(wasteMissingDays(sales, [line("2026-12-01"), line("2026-12-03")], "k1", "2026-12-01", "2026-12-04", null), ["2026-12-02"]);
  assert.deepEqual(wasteMissingDays([o("2026-12-04", { status: "cancelled" })], [], "k1", "2026-12-04", "2026-12-04", null), []);
});

test("a part count is not missing", () => {
  const five = o("2026-12-03", { lines: ["a", "b", "c", "d", "e"].map((d) => ({ dishId: d, name: d, qty: 1 })) });
  assert.deepEqual(wasteMissingDays([five], [line("2026-12-03", "a"), line("2026-12-03", "b")], "k1", "2026-12-03", "2026-12-03", null), []);
});

test("days come in order and stay inside the span", () => {
  const out = wasteMissingDays([o("2026-12-03"), o("2026-11-30"), o("2026-12-01"), o("2026-12-05")], [], "k1", "2026-12-01", "2026-12-04", null);
  assert.deepEqual(out, ["2026-12-01", "2026-12-03"]);
});

test("another kitchen's sales and counts do not count", () => {
  assert.deepEqual(wasteMissingDays([o("2026-12-01", { kitchenId: "k2" })], [], "k1", "2026-12-01", "2026-12-01", null), []);
  assert.deepEqual(wasteMissingDays([o("2026-12-01")], [line("2026-12-01", "d-dal", "k2")], "k1", "2026-12-01", "2026-12-01", null), ["2026-12-01"]);
});
