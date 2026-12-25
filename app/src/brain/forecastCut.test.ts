// 1-S22: A1's lost rows become one cut for a slot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { forecastCut } from "./forecastCut";
import { LOST_DEMAND_PARAMS } from "./lostDemand.params";
import type { LostDemandSlotRow } from "./lostDemandSlots";

const P = { ...LOST_DEMAND_PARAMS, version: "lost_demand@0" };
const row = (o: Partial<LostDemandSlotRow>): LostDemandSlotRow => ({ kitchenId: "k1", slot: "2026-12-11T13", kind: "sold_out", dishId: "veg-thali", looks: 0, refused: 0, lost: 0, ...o });
const x = (o: Partial<Parameters<typeof forecastCut>[0]> = {}) => ({ kitchenId: "k1", slot: "2026-12-11T13", of: "dish:veg-thali" as const, sold: 6, openMin: 20, slotMin: 60, rows: [] as LostDemandSlotRow[], ...o });

test("a cut-short dish slot gets A1's guess", () => {
  assert.deepEqual(forecastCut(x(), P), { cutShort: true, guess: 18, lost: 0 });
});

test("a whole slot has no guess", () => {
  assert.deepEqual(forecastCut(x({ openMin: 60 }), P), { cutShort: false, guess: null, lost: 0 });
});

test("lost is picked by dish, or by no dish for orders", () => {
  const rows = [row({ lost: 2 }), row({ dishId: "paneer-roll", lost: 5 }), row({ dishId: null, kind: "kitchen_closed", lost: 3 })];
  assert.equal(forecastCut(x({ rows }), P).lost, 2);
  assert.equal(forecastCut(x({ rows, of: "orders" }), P).lost, 3);
});

test("rows of another slot or kitchen are left out", () => {
  const rows = [row({ kitchenId: "k2", lost: 4 }), row({ slot: "2026-12-11T14", lost: 7 })];
  assert.equal(forecastCut(x({ rows }), P).lost, 0);
});
