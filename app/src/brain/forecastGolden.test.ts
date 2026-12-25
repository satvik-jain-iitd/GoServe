// 1-S15: the golden set of the forecast, 6 made-up weeks of one kitchen. The expect block is worked by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FORECAST_GOLDEN as G } from "./golden/forecast.golden";
import { forecastDemandOf } from "./forecastDemand";
import { FORECAST_PARAMS } from "./forecast.params";
import { forecastReplay, forecastReplayScore } from "./forecastReplay";

const run = () => forecastReplayScore(forecastReplay(G.counts.map((c) => forecastDemandOf(c, G.cuts[c.slot] ?? null)), G.replayDays, G.specialDays, FORECAST_PARAMS));

test("the set is what it says", () => {
  assert.deepEqual([G.kitchenId, G.madeUp, G.openHours, G.from, G.to], ["golden-k1", true, [12, 13, 14, 19, 20, 21], "2026-10-30", "2026-12-10"]);
  assert.equal(G.counts.length, 252);
  for (const c of G.counts) {
    const want = c.slot.startsWith("2026-12-04") ? 30 : c.slot === "2026-12-03T13" ? 4 : 10;
    assert.equal(c.count, want, c.slot);
    assert.deepEqual([c.kitchenId, c.of], ["golden-k1", "orders"]);
  }
});

test("the three odd slots are there", () => {
  assert.deepEqual(G.cuts["2026-12-03T13"], { cutShort: true, guess: 10, lost: 0 });
  assert.deepEqual(G.cuts["2026-12-02T20"], { cutShort: true, guess: null, lost: 0 });
  assert.ok(G.specialDays.some((d) => d.day === "2026-12-04" && d.kind === "festival"));
});

test("the stored answers, worked by hand", () => {
  assert.deepEqual(G.expect["last_week@1"], { n: 41, dropped: 1, wape: 120 / 530, bias: -120 / 530, inBand: 35 / 41 });
  assert.deepEqual(G.expect["median_4wk@1"], { n: 42, dropped: 0, wape: 120 / 540, bias: -120 / 540, inBand: 36 / 42 });
});

test("the scores match the stored answers", () => {
  assert.deepEqual(run(), G.expect);
});

test("the same every run", () => {
  assert.deepEqual(run(), run());
});
