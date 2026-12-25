import { test } from "node:test";
import assert from "node:assert/strict";
import { forecastOrderCounts, type ForecastOrderIn } from "./forecastOrderCounts";

const at = (hm: string, day = "2026-12-11") => `${day}T${hm}:00+05:30`;
const row = (orderId: string, hm: string, o: Partial<ForecastOrderIn> = {}): ForecastOrderIn => ({ orderId, kitchenId: "k1", placedAt: at(hm), synthetic: false, ...o });
const c = (slot: string, count: number) => ({ kitchenId: "k1", slot, of: "orders", count });

test("orders fall in their India hour", () => {
  const out = forecastOrderCounts([row("o1", "13:05"), row("o2", "13:40"), row("o3", "13:59"), row("o4", "14:00")], "k1", ["2026-12-11T13", "2026-12-11T14"]);
  assert.deepEqual(out, { counts: [c("2026-12-11T13", 3), c("2026-12-11T14", 1)], outsideOpen: [] });
});

test("a quiet open hour is 0", () => {
  assert.deepEqual(forecastOrderCounts([], "k1", ["2026-12-11T12"]).counts, [c("2026-12-11T12", 0)]);
});

test("an order outside the open hours is listed, not counted", () => {
  const out = forecastOrderCounts([row("o9", "16:10")], "k1", ["2026-12-11T13"]);
  assert.deepEqual(out, { counts: [c("2026-12-11T13", 0)], outsideOpen: ["o9"] });
});

test("synthetic rows are left out, cancelled rows stay", () => {
  // The input carries no status, so a cancelled order is a plain row and is counted.
  const out = forecastOrderCounts([row("s1", "13:10", { synthetic: true }), row("x1", "13:20")], "k1", ["2026-12-11T13"]);
  assert.deepEqual(out.counts, [c("2026-12-11T13", 1)]);
});

test("another kitchen is left out", () => {
  const out = forecastOrderCounts([row("o2", "13:10", { kitchenId: "k2" }), row("o3", "16:10", { kitchenId: "k2" })], "k1", ["2026-12-11T13"]);
  assert.deepEqual(out, { counts: [c("2026-12-11T13", 0)], outsideOpen: [] });
});
