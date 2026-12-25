import { test } from "node:test";
import assert from "node:assert/strict";
import { lostDemandRecovered, type LostDemandOrder } from "./lostDemandRecovered";
import { LOST_DEMAND_PARAMS } from "./lostDemand.params";
import type { LostDemandLine } from "./lostDemand";

const P = { ...LOST_DEMAND_PARAMS, recoverMin: 30, version: "lost_demand@0" };
const at = (hm: string) => `2026-12-14T${hm}:00+05:30`;
const line = (hm: string, o: Partial<LostDemandLine> = {}): LostDemandLine =>
  ({ id: "x1", kind: "sold_out", stage: "place", kitchenId: "k1", dishes: [{ id: "veg-thali", qty: 1 }], pin: null, at: at(hm), who: "w1", ...o });
const order = (hm: string, dishIds: string[], o: Partial<LostDemandOrder> = {}): LostDemandOrder => ({ who: "w1", kitchenId: "k1", at: at(hm), dishIds, ...o });
const marks = (l: LostDemandLine, os: LostDemandOrder[]) => {
  const [m] = lostDemandRecovered([l], os, P);
  return { kitchen: m.kitchenRecovered, dish: m.dishRecovered };
};

test("another dish at the same kitchen recovers the kitchen, not the dish", () => {
  const l = line("13:10");
  const [m] = lostDemandRecovered([l], [order("13:14", ["dal-rice"])], P);
  assert.deepEqual(m, { ...l, kitchenRecovered: true, dishRecovered: false });
});

test("a closed kitchen that opens and gets the order", () => {
  assert.equal(marks(line("10:40", { kind: "kitchen_closed", dishes: [] }), [order("11:05", ["dal-rice"])]).kitchen, true);
});

test("no order inside the window", () => {
  assert.deepEqual(marks(line("13:10"), [order("13:45", ["veg-thali"])]), { kitchen: false, dish: false });
});

test("an order before the refusal does not count", () => {
  assert.deepEqual(marks(line("13:10"), [order("13:05", ["veg-thali"])]), { kitchen: false, dish: false });
});

test("the same dish later recovers the dish", () => {
  assert.deepEqual(marks(line("13:10"), [order("13:20", ["veg-thali"])]), { kitchen: true, dish: true });
});

test("a line with no who is never recovered, and another person or kitchen does not count", () => {
  const { who: _w, ...noWho } = line("13:10");
  assert.deepEqual(marks(noWho, [order("13:20", ["veg-thali"])]), { kitchen: false, dish: false });
  assert.deepEqual(marks(line("13:10"), [order("13:20", ["veg-thali"], { who: "w2" }), order("13:20", ["veg-thali"], { kitchenId: "k2" })]), { kitchen: false, dish: false });
});

test("a not-served line is recovered by an order at any kitchen", () => {
  assert.equal(marks(line("13:10", { kind: "not_served", kitchenId: null, dishes: [] }), [order("13:20", [], { kitchenId: "k2" })]).kitchen, true);
});
