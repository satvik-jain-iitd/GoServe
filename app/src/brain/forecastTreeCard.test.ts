// 1-S18: the five numbers of the later tree model.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FORECAST_TREE_CARD as C, forecastTreeWins } from "./forecastTreeCard";
import { adviserCardCheck } from "./adviserCard";
import type { ForecastScore } from "./forecastScore";

const s = (wape: number | null, inBand: number | null): ForecastScore => ({ n: 10, dropped: 0, wape, bias: 0, inBand });

test("the five numbers", () => {
  assert.equal(C.adviser, "forecast_tree@0");
  assert.equal(C.expected_output_format, "{ mid, lo, hi } per kitchen and hour slot");
  assert.equal(C.max_latency_ms, 60000);
  assert.equal(C.min_quality_score, 0.9);
  assert.equal(C.cost_cap_per_call, 0);
  assert.equal(C.deterministic_fallback, "median_4wk@1");
  assert.equal(Object.isFrozen(C), true);
});

test("the quality rule in words", () => {
  assert.equal(C.quality_rule, "tree WAPE divided by median_4wk@1 WAPE is 0.9 or less on the last 4 replayed weeks, and band share is not lower");
});

test("F4's check accepts it", () => {
  assert.deepEqual(adviserCardCheck(C), { ok: true });
});

test("the win test", () => {
  assert.equal(forecastTreeWins(s(0.18, 0.8), s(0.2, 0.8), C), true);
  assert.equal(forecastTreeWins(s(0.19, 0.8), s(0.2, 0.8), C), false);
  assert.equal(forecastTreeWins(s(0.18, 0.7), s(0.2, 0.8), C), false);
  assert.equal(forecastTreeWins(s(null, 0.8), s(0.2, 0.8), C), false);
  assert.equal(forecastTreeWins(s(0.18, 0.8), s(0, 0.8), C), false);
});
