import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteSold, type WasteOrder } from "./wasteSold";

const o = (p: Partial<WasteOrder> = {}): WasteOrder => ({
  orderId: "o1", kitchenId: "k1", status: "delivered", placedAt: "2026-12-03T13:00:00+05:30", deliveredAt: "2026-12-03T13:40:00+05:30",
  cookedAt: "2026-12-03T13:05:00+05:30", cancelledAt: null, cancelledBy: null, reasonCode: null,
  lines: [{ dishId: "d-dal", name: "Dal Tadka", qty: 1 }], ...p,
});
const dal = (qty: number) => [{ dishId: "d-dal", name: "Dal Tadka", qty }];
const three = [o({ lines: dal(2) }), o({ lines: dal(1) }), o({ lines: dal(3) })];

test("delivered plates add up per dish", () => {
  assert.deepEqual(wasteSold(three, "k1", "2026-12-03", null), { "d-dal": 6 });
});

test("a cancelled order sells nothing", () => {
  assert.deepEqual(wasteSold([...three, o({ status: "cancelled", lines: dal(2) })], "k1", "2026-12-03", null), { "d-dal": 6 });
});

test("another kitchen is not counted", () => {
  assert.deepEqual(wasteSold([...three, o({ kitchenId: "k2", lines: dal(4) })], "k1", "2026-12-03", null), { "d-dal": 6 });
});

test("a late-night order sits in the day it was placed", () => {
  const late = o({ placedAt: "2026-12-04T00:15:00+05:30", deliveredAt: "2026-12-04T00:40:00+05:30" });
  assert.deepEqual(wasteSold([late], "k1", "2026-12-03", { opensAt: "18:00", closesAt: "02:00" }), { "d-dal": 1 });
  assert.deepEqual(wasteSold([late], "k1", "2026-12-04", { opensAt: "18:00", closesAt: "02:00" }), {});
});

test("two lines of one dish in one order add up", () => {
  const one = o({ lines: [{ dishId: "d-dal", name: "Dal Tadka", qty: 1 }, { dishId: "d-dal", name: "Dal Tadka + ghee", qty: 2 }] });
  assert.deepEqual(wasteSold([one], "k1", "2026-12-03", null), { "d-dal": 3 });
});
