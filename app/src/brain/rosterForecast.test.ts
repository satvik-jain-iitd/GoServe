import { test } from "node:test";
import assert from "node:assert/strict";
import { rosterOrdersBySlot } from "./rosterForecast";
import type { ForecastOf, SlotForecast } from "./time";

const row = (kitchenId: string, slot: string, mid: number, of: ForecastOf = "orders"): SlotForecast => ({ kitchenId, slot, of, mid, lo: 0, hi: 3, days: 0 });

test("four rows of one slot add up", () => {
  const out = rosterOrdersBySlot([1, 2, 2, 1].map((m) => row("k1", "2026-12-12T13", m)), "2026-12-12");
  assert.equal(out["2026-12-12T13"], 6);
});

test("two kitchens make one city pool", () => {
  const out = rosterOrdersBySlot([row("k1", "2026-12-12T13", 4), row("k2", "2026-12-12T13", 2)], "2026-12-12");
  assert.equal(out["2026-12-12T13"], 6);
});

test("a slot with no row is null, not 0", () => {
  const out = rosterOrdersBySlot([row("k1", "2026-12-12T13", 4)], "2026-12-12");
  assert.equal(Object.keys(out).length, 24);
  assert.equal(out["2026-12-12T15"], null);
});

test("only the asked India day counts", () => {
  const out = rosterOrdersBySlot([row("k1", "2026-12-12T13", 4), row("k1", "2026-12-13T00", 5)], "2026-12-12");
  assert.equal(out["2026-12-12T13"], 4);
  assert.equal("2026-12-13T00" in out, false);
});

test("only order forecasts count", () => {
  const out = rosterOrdersBySlot([row("k1", "2026-12-12T13", 9, "dish:d1")], "2026-12-12");
  assert.equal(out["2026-12-12T13"], null);
});
