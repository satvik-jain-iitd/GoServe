import { test } from "node:test";
import assert from "node:assert/strict";
import { wasteDayOf, type WasteDayInput } from "./wasteDay";
import { WASTE_PARAMS } from "./waste.params";
import type { WasteLine } from "./wasteLine";
import type { WasteOrder } from "./wasteSold";

const ln = (dishId: string, dishName: string, cooked: number, left: number, o: Partial<WasteLine> = {}): WasteLine =>
  ({ kitchenId: "k1", day: "2026-12-03", slot: "day", dishId, dishName, cooked, left, went: "thrown", ...o });
const three = [ln("d-dal", "Dal Tadka", 40, 6), ln("d-rice", "Jeera Rice", 50, 2), ln("d-thali", "Paneer Thali", 20, 1)];
const input = (o: Partial<WasteDayInput> = {}): WasteDayInput => ({ kitchenId: "k1", day: "2026-12-03", hours: null, lines: three, orders: [], costs: [], ...o });
const r3 = (n: number | null) => (n === null ? null : Math.round(n * 1000) / 1000);
const cost = (dishId: string, costPaise: number) => ({ dishId, costPaise, fromDay: "2026-12-01", savedAt: "2026-12-01T10:00:00+05:30" });
const order = (o: Partial<WasteOrder>): WasteOrder => ({
  orderId: "o1", kitchenId: "k1", status: "delivered", placedAt: "2026-12-03T13:00:00+05:30", deliveredAt: "2026-12-03T13:40:00+05:30",
  cookedAt: null, cancelledAt: null, cancelledBy: null, reasonCode: null, lines: [], ...o,
});

test("the day sums the counted dishes", () => {
  const d = wasteDayOf(input(), WASTE_PARAMS);
  assert.deepEqual([d.there, d.countedLeft, r3(d.share), d.goalMet], [110, 9, 0.082, false]);
});

test("under the goal is met", () => {
  const d = wasteDayOf(input({ lines: [three[0], ln("d-rice", "Jeera Rice", 50, 1), three[2]] }), WASTE_PARAMS);
  assert.deepEqual([r3(d.share), d.goalMet], [0.073, true]);
});

test("the dish that lost most money is first", () => {
  const d = wasteDayOf(input({ costs: [cost("d-rice", 2200), cost("d-dal", 3800)] }), WASTE_PARAMS);
  assert.deepEqual(d.rows.map((r) => r.dishName), ["Dal Tadka", "Jeera Rice", "Paneer Thali"]);
  assert.equal(d.lostPaise, 27200);
  assert.equal(d.rows[2].money.note, "cost not set");
  assert.equal(d.ruleVersion, "waste_ledger@1");
});

test("a dish sold with no count makes the day part", () => {
  const orders = [order({ lines: [{ dishId: "d-thali", name: "Paneer Thali", qty: 12 }] })];
  const d = wasteDayOf(input({ lines: three.slice(0, 2), orders }), WASTE_PARAMS);
  assert.deepEqual([d.notCounted, d.part, r3(d.share), d.there, d.countedLeft], [1, true, 0.089, 90, 8]);
  const thali = d.rows.find((r) => r.dishId === "d-thali");
  assert.deepEqual([thali?.dishName, thali?.sold, thali?.check.state], ["Paneer Thali", 12, "not counted"]);
});

test("no line at all cannot be counted", () => {
  const d = wasteDayOf(input({ lines: [] }), WASTE_PARAMS);
  assert.deepEqual([d.share, d.goalMet, d.note, d.ruleVersion, d.rows.length], [null, null, "cannot be counted", "waste_ledger@1", 0]);
});

test("yesterday's kept food is carried in", () => {
  const d = wasteDayOf(input({ lines: [...three, ln("d-dal", "Dal Tadka", 30, 4, { day: "2026-12-02", went: "kept" })] }), WASTE_PARAMS);
  assert.equal(d.rows.find((r) => r.dishId === "d-dal")?.carriedIn, 4);
  assert.equal(d.there, 114);
});

test("only the asked kitchen and day are summed; a fix wins", () => {
  const lines = [...three, ln("d-dal", "Dal Tadka", 99, 0, { kitchenId: "k2" }), ln("d-rice", "Jeera Rice", 50, 0, { day: "2026-12-04" }),
    ln("d-dal", "Dal Tadka", 30, 6, { savedAt: "2026-12-03T22:00:00+05:30" }), ln("d-dal", "Dal Tadka", 40, 6, { savedAt: "2026-12-03T22:30:00+05:30" })];
  const d = wasteDayOf(input({ lines }), WASTE_PARAMS);
  assert.equal(d.rows.length, 3);
  assert.equal(d.there, 110);
});

test("plates lost after cooking are in the row and are priced", () => {
  const orders = [order({ status: "cancelled", deliveredAt: null, cookedAt: "2026-12-03T13:05:00+05:30", cancelledAt: "2026-12-03T13:20:00+05:30",
    lines: [{ dishId: "d-dal", name: "Dal Tadka", qty: 2 }] })];
  const d = wasteDayOf(input({ orders, costs: [cost("d-dal", 3800)] }), WASTE_PARAMS);
  const dal = d.rows.find((r) => r.dishId === "d-dal");
  assert.deepEqual([dal?.lost, dal?.money.lostPaise], [2, 7600]);
});
