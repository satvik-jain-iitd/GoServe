// 1-S05: from sales to demand in a cut-short slot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { forecastDemandOf } from "./forecastDemand";
import type { ForecastOf, SlotCount } from "./time";

const c = (of: ForecastOf, count: number): SlotCount => ({ kitchenId: "k1", slot: "2026-12-11T13", of, count });

test("a cut-short dish uses A1's guess", () => {
  assert.deepEqual(forecastDemandOf(c("dish:veg-thali", 12), { cutShort: true, guess: 30, lost: 0 }), { kitchenId: "k1", slot: "2026-12-11T13", of: "dish:veg-thali", sold: 12, demand: 30, mark: "fixed" });
});

test("cannot tell is unknown, never the low sale", () => {
  const r = forecastDemandOf(c("dish:veg-thali", 12), { cutShort: true, guess: null, lost: 0 });
  assert.equal(r.demand, null);
  assert.equal(r.mark, "unknown");
});

test("a whole slot is what was sold", () => {
  for (const cut of [null, { cutShort: false, guess: null, lost: 0 }]) {
    const r = forecastDemandOf(c("dish:veg-thali", 12), cut);
    assert.deepEqual([r.demand, r.mark], [12, "sold"]);
  }
  assert.deepEqual(forecastDemandOf(c("dish:veg-thali", 12), { cutShort: false, guess: null, lost: 4 }).mark, "sold");
});

test("orders add the lost orders", () => {
  const r = forecastDemandOf(c("orders", 3), { cutShort: false, guess: null, lost: 2 });
  assert.deepEqual([r.sold, r.demand, r.mark], [3, 5, "with_lost"]);
});

test("orders in a cut-short slot also use the guess", () => {
  const r = forecastDemandOf(c("orders", 3), { cutShort: true, guess: 9, lost: 2 });
  assert.deepEqual([r.demand, r.mark], [9, "fixed"]);
});
