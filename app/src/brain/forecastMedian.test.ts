// 1-S07: median of the same hour on the last 4 same weekdays.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ForecastDemandRow } from "./forecastDemand";
import type { ForecastSeen } from "./forecastLastWeek";
import { forecastMedian } from "./forecastMedian";
import { FORECAST_PARAMS } from "./forecast.params";

const P = { ...FORECAST_PARAMS, version: "forecast@0" };
const row = (day: string, demand: number | null): ForecastDemandRow => ({ kitchenId: "k1", slot: `${day}T13`, of: "orders", sold: demand ?? 0, demand, mark: demand === null ? "unknown" : "sold" });
const FRI: Record<string, number> = { "2026-11-13": 18, "2026-11-20": 22, "2026-11-27": 20, "2026-12-04": 26 };
const rows = (o: Record<string, number | null> = {}) => Object.entries({ ...FRI, ...o }).map(([d, v]) => row(d, v));
const seen = (past: ForecastDemandRow[]): ForecastSeen => ({ now: "2026-12-10T15:00:00.000Z", kitchenId: "k1", slot: "2026-12-11T13", of: "orders", past });

test("the median of four Fridays", () => {
  assert.deepEqual(forecastMedian(seen(rows()), P), {
    chose: { mid: 21, lo: 18, hi: 26, days: 4, used: Object.entries(FRI).map(([day, demand]) => ({ day, demand })), left: [] },
    ruleVersion: "median_4wk@1",
  });
});

test("two days are not enough", () => {
  assert.deepEqual(forecastMedian(seen([row("2026-11-13", 18), row("2026-12-04", 26)]), P).chose, { none: "not_enough_days", lastWeek: 26 });
});

test("an unknown day is left out and named", () => {
  const c = forecastMedian(seen(rows({ "2026-11-27": null })), P).chose;
  assert.ok("mid" in c);
  assert.deepEqual([c.mid, c.lo, c.hi, c.days, c.left], [22, 18, 26, 3, [{ day: "2026-11-27", why: "unknown" }]]);
});

test("five weeks back is not read", () => {
  assert.deepEqual(forecastMedian(seen([...rows(), row("2026-11-06", 40)]), P), forecastMedian(seen(rows()), P));
});

test("a missing day is named", () => {
  const c = forecastMedian(seen(rows().filter((r) => !r.slot.startsWith("2026-11-20"))), P).chose;
  assert.ok("mid" in c);
  assert.deepEqual([c.days, c.left], [3, [{ day: "2026-11-20", why: "missing" }]]);
});

test("a skipped day is special", () => {
  const c = forecastMedian(seen(rows()), P, new Set(["2026-11-20"])).chose;
  assert.ok("mid" in c);
  assert.deepEqual([c.days, c.left], [3, [{ day: "2026-11-20", why: "special" }]]);
});
