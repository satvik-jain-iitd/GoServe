// 1-S14: replay past weeks in time order, with no peeking (Uber, Forecasting at Uber).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ForecastDemandRow } from "./forecastDemand";
import { FORECAST_PARAMS } from "./forecast.params";
import { forecastReplay, forecastReplayScore } from "./forecastReplay";
import { addDays } from "./time";

const P = { ...FORECAST_PARAMS, version: "forecast@0" };
const ROWS: ForecastDemandRow[] = [];
for (let d = "2026-11-06"; d <= "2026-12-11"; d = addDays(d, 1)) ROWS.push({ kitchenId: "k1", slot: `${d}T13`, of: "orders", sold: Number(d.slice(8)), demand: Number(d.slice(8)), mark: "sold" });
const WEEK = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"];

test("no peeking", () => {
  const [r] = forecastReplay(ROWS, ["2026-12-11"], [], P);
  assert.equal(r.real, 11);
  assert.ok("used" in r.median && r.median.used.every((u) => u.day < "2026-12-11"));
  assert.ok("used" in r.lastWeek);
  assert.deepEqual(r.lastWeek.used, [{ day: "2026-12-04", demand: 4 }]);
});

test("one row per open slot of the days asked", () => {
  const out = forecastReplay(ROWS, WEEK, [], P);
  assert.equal(out.length, 7);
  assert.deepEqual(out.map((r) => r.slot.slice(0, 10)), WEEK);
  for (const r of out) assert.ok(typeof r.real === "number" && "mid" in r.lastWeek && "mid" in r.median);
});

test("order does not matter", () => {
  assert.deepEqual(forecastReplay([...ROWS].reverse(), WEEK, [], P), forecastReplay(ROWS, WEEK, [], P));
});

test("two scores side by side", () => {
  const s = forecastReplayScore(forecastReplay(ROWS, WEEK, [], P));
  assert.deepEqual(Object.keys(s).sort(), ["last_week@1", "median_4wk@1"]);
  assert.equal(s["last_week@1"].n, 7);
  assert.equal(s["median_4wk@1"].n, 7);
});
