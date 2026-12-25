// 1-S08: special days are kept out of the average, and named on the guess (DoorDash Cascade: handled apart).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ForecastDemandRow } from "./forecastDemand";
import type { ForecastSeen } from "./forecastLastWeek";
import { forecastMedian } from "./forecastMedian";
import { FORECAST_PARAMS, type ForecastSpecialKind } from "./forecast.params";
import { forecastSpecial, forecastSpecialCheck, type ForecastSpecialDay } from "./forecastSpecial";

const P = { ...FORECAST_PARAMS, version: "forecast@0" };
const row = (day: string, demand: number): ForecastDemandRow => ({ kitchenId: "k1", slot: `${day}T13`, of: "orders", sold: demand, demand, mark: "sold" });
const FRI = [row("2026-11-13", 18), row("2026-11-20", 22), row("2026-11-27", 20), row("2026-12-04", 26)];
const seen = (past: ForecastDemandRow[]): ForecastSeen => ({ now: "2026-12-10T15:00:00.000Z", kitchenId: "k1", slot: "2026-12-11T13", of: "orders", past });
const sp = (day: string, kind: ForecastSpecialKind): ForecastSpecialDay => ({ day, city: "patna", kind, name: "made up", source: "made up for a test" });

test("a festival in the past is left out", () => {
  const c = forecastSpecial({ ...seen(FRI), specialDays: [sp("2026-12-04", "festival")] }, P).chose;
  assert.ok("mid" in c);
  assert.deepEqual([c.mid, c.lo, c.hi, c.days, c.left], [20, 18, 22, 3, [{ day: "2026-12-04", why: "special" }]]);
});

test("a special day ahead is named", () => {
  const d = forecastSpecial({ ...seen(FRI), specialDays: [sp("2026-12-11", "exam")] }, P);
  assert.ok("mid" in d.chose);
  assert.deepEqual([d.chose.mid, d.chose.special, d.chose.label, d.ruleVersion], [21, "exam", "Special day. Plan by hand.", "median_4wk@1"]);
});

test("a special day ahead with no guess still carries the label", () => {
  const two = [row("2026-11-13", 18), row("2026-12-04", 26)];
  assert.deepEqual(forecastSpecial({ ...seen(two), specialDays: [sp("2026-12-11", "exam")] }, P).chose, { none: "not_enough_days", lastWeek: 26, special: "exam", label: "Special day. Plan by hand." });
});

test("the list check", () => {
  assert.equal(forecastSpecialCheck([{ kind: "cricket", source: "x" }], P), "unknown_kind");
  assert.equal(forecastSpecialCheck([{ kind: "exam", source: " " }], P), "source_missing");
  assert.equal(forecastSpecialCheck([sp("2026-12-11", "exam")], P), null);
});

test("no special day is the same as the median", () => {
  assert.deepEqual(forecastSpecial({ ...seen(FRI), specialDays: [] }, P), forecastMedian(seen(FRI), P));
});
