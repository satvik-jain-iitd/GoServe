import { test } from "node:test";
import assert from "node:assert/strict";
import { forecastScore, type ForecastPair } from "./forecastScore";

const p = (mid: number | null, real: number | null, lo = mid, hi = mid): ForecastPair => ({ mid, lo, hi, real });

test("miss and bias", () => {
  const s = forecastScore([p(20, 25), p(10, 10), p(30, 15)]);
  assert.equal(s.n, 3);
  assert.equal(s.dropped, 0);
  assert.equal(s.wape, 20 / 50);
  assert.equal(s.bias, 10 / 50);
});

test("share inside the band", () => {
  assert.equal(forecastScore([p(21, 21, 18, 26), p(21, 30, 18, 26)]).inBand, 0.5);
  assert.equal(forecastScore([p(21, 18, 18, 26), p(21, 26, 18, 26)]).inBand, 1, "the band ends count as inside");
});

test("an unknown real or a missing guess is dropped", () => {
  const s = forecastScore([p(20, null), p(null, 10), p(10, 10)]);
  assert.equal(s.dropped, 2);
  assert.equal(s.n, 1);
});

test("zero real gives null, never a division by 0", () => {
  const s = forecastScore([p(3, 0), p(2, 0)]);
  assert.equal(s.wape, null);
  assert.equal(s.bias, null);
  assert.equal(s.n, 2);
});

test("nothing to score", () => {
  assert.deepEqual(forecastScore([]), { n: 0, dropped: 0, wape: null, bias: null, inBand: null });
});
