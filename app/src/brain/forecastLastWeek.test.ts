// 1-S06: same hour last week, the naive yardstick (Uber, Forecasting at Uber).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ForecastDemandMark, ForecastDemandRow } from "./forecastDemand";
import { forecastLastWeek, type ForecastSeen } from "./forecastLastWeek";
import { FORECAST_PARAMS } from "./forecast.params";
import type { ForecastOf } from "./time";

const row = (slot: string, demand: number | null, mark: ForecastDemandMark = "sold", o: { kitchenId?: string; of?: ForecastOf } = {}): ForecastDemandRow =>
  ({ kitchenId: o.kitchenId ?? "k1", slot, of: o.of ?? "orders", sold: demand ?? 0, demand, mark });
const seen = (past: ForecastDemandRow[]): ForecastSeen => ({ now: "2026-12-10T15:00:00.000Z", kitchenId: "k1", slot: "2026-12-11T13", of: "orders", past });
const P = { ...FORECAST_PARAMS, version: "forecast@0" };

test("last week's same hour is the guess", () => {
  assert.deepEqual(forecastLastWeek(seen([row("2026-12-04T13", 22)]), P), {
    chose: { mid: 22, lo: 22, hi: 22, days: 1, used: [{ day: "2026-12-04", demand: 22 }], left: [] }, ruleVersion: "last_week@1",
  });
});

test("no open slot last week is no guess", () => {
  assert.deepEqual(forecastLastWeek(seen([]), P), { chose: { none: "no_last_week", lastWeek: null }, ruleVersion: "last_week@1" });
});

test("an unknown slot last week is no guess", () => {
  assert.deepEqual(forecastLastWeek(seen([row("2026-12-04T13", null, "unknown")]), P).chose, { none: "last_week_unknown", lastWeek: null });
});

test("a row of the target day or later is never read", () => {
  assert.deepEqual(forecastLastWeek(seen([row("2026-12-11T13", 99)]), P).chose, { none: "no_last_week", lastWeek: null });
});

test("another kitchen, hour or of is ignored", () => {
  const past = [row("2026-12-04T13", 5, "sold", { kitchenId: "k2" }), row("2026-12-04T14", 6), row("2026-12-04T13", 7, "sold", { of: "dish:veg-thali" })];
  assert.deepEqual(forecastLastWeek(seen(past), P).chose, { none: "no_last_week", lastWeek: null });
});
