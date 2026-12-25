import { test } from "node:test";
import assert from "node:assert/strict";
import { READY_MEDIAN_CARD, readyTimeMedianAdviser, readyTimeMedianGuess } from "./readyTimeAdviser";
import type { ReadyTimeSeen } from "./readyTimeSeen";

const seen = (o: Partial<ReadyTimeSeen> = {}): ReadyTimeSeen => ({
  now: "2026-12-11T07:35:00.000Z", kitchenId: "hsr", orderId: "x1", hourIst: 13, weekday: 5, itemCount: 3, lineCount: 2, onStove: 0,
  fixedPrepMin: 15, median: { minutes: 12, from: "hour", n: 30 }, ...o,
});

test("the card holds the four plain numbers", () => {
  const { expected_output_format, max_latency_ms, cost_cap_per_call, deterministic_fallback } = READY_MEDIAN_CARD;
  assert.deepEqual({ expected_output_format, max_latency_ms, cost_cap_per_call, deterministic_fallback }, {
    expected_output_format: "readyMin: a number from 1 to 90", max_latency_ms: 50, cost_cap_per_call: "0", deterministic_fallback: "the kitchen's fixed prep minutes",
  });
  assert.ok(Object.isFrozen(READY_MEDIAN_CARD));
});

test("the card's quality floor is the gate in words", () => {
  assert.equal(READY_MEDIAN_CARD.min_quality_score, "average miss at least 15% under the fixed rule on 200 real orders, and not late more often");
});

test("the median adviser answers the median as a ready time", async () => {
  const want = { readyMin: 12, readyAt: "2026-12-11T07:47:00.000Z" };
  assert.deepEqual(await readyTimeMedianAdviser.advise(seen()), want);
  assert.deepEqual(readyTimeMedianGuess(seen()), want);
});

test("with only the default the adviser has no view", async () => {
  const s = seen({ median: { minutes: 15, from: "default", n: 4 } });
  assert.equal(await readyTimeMedianAdviser.advise(s), null);
  assert.equal(readyTimeMedianGuess(s), null);
});

test("the adviser is named ready_median, version 1", () => {
  assert.equal(readyTimeMedianAdviser.name, "ready_median");
  assert.equal(readyTimeMedianAdviser.version, "1");
});
