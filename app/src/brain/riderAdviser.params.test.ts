import { test } from "node:test";
import assert from "node:assert/strict";
import { RIDER_ADVISER_PARAMS } from "./riderAdviser.params";
import { adviserCardCheck } from "./adviserCard";
import { seatMayAsk } from "./seatLimit";
import { SEAT_GUARD_PARAMS } from "./seat.params";

const at = "2026-12-11T13:00:00+05:30";

test("version 1 numbers", () => {
  const p = RIDER_ADVISER_PARAMS;
  assert.deepEqual([p.version, p.model, p.maxLatencyMs, p.costCapUsd, p.minConfidence, p.maxOptions], ["rider_adviser@1", "typesafe/jev-1.13", 1500, 0.001, 0.7, 5]);
  assert.match(p.version, /^[a-z][a-z0-9_]*@[0-9]+$/);
});

test("the quality bar", () => {
  assert.deepEqual({ ...RIDER_ADVISER_PARAMS.quality }, { goldenSize: 40, minFine: 36, maxForbidden: 0, notBelowRule: true });
});

test("the card", () => {
  const c = RIDER_ADVISER_PARAMS.card;
  assert.equal(c.adviser, "rider_adviser@1");
  assert.equal(c.expected_output_format, "{ choice: 'A' | 'B' | 'C' | 'D' | 'E' | 'none', confidence: 0 to 1 }");
  assert.equal(c.deterministic_fallback, "today's rule pick (rider_fewest_trips@1)");
  assert.equal(c.min_quality_score, 0.9);
  assert.equal(c.cost_cap_per_call, 0.001);
  assert.equal(c.max_latency_ms, RIDER_ADVISER_PARAMS.maxLatencyMs);
  assert.deepEqual(adviserCardCheck(c), { ok: true });
});

test("the daily cap is 0, so the guard says no", () => {
  assert.equal(RIDER_ADVISER_PARAMS.dailyCap, 0);
  assert.deepEqual(seatMayAsk({ dailyCap: RIDER_ADVISER_PARAMS.dailyCap }, { callsToday: 0, failsInARow: 0 }, at, SEAT_GUARD_PARAMS), { ok: false, why: "daily_cap" });
});

test("a cap of 200", () => {
  const p = { ...RIDER_ADVISER_PARAMS, version: "rider_adviser@0", dailyCap: 200 };
  assert.deepEqual(seatMayAsk(p, { callsToday: 199, failsInARow: 0 }, at, SEAT_GUARD_PARAMS), { ok: true });
  assert.deepEqual(seatMayAsk(p, { callsToday: 200, failsInARow: 0 }, at, SEAT_GUARD_PARAMS), { ok: false, why: "daily_cap" });
});

test("the object is frozen", () => {
  assert.equal(Object.isFrozen(RIDER_ADVISER_PARAMS), true);
  assert.equal(Object.isFrozen(RIDER_ADVISER_PARAMS.quality), true);
  assert.equal(Object.isFrozen(RIDER_ADVISER_PARAMS.card), true);
});
