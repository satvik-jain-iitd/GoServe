import { test } from "node:test";
import assert from "node:assert/strict";
import { PARAMS_VERSION } from "./params";
import { COOK_PLAN_PARAMS, COOK_SCORE_PARAMS } from "./cookPlan.params";

test("the plan numbers are version 1", () => {
  assert.deepEqual({ ...COOK_PLAN_PARAMS }, { version: "cook_plan_waves@1", safetyShare: 0.1, leadMin: 10, smallRatio: 2 });
});

test("the score numbers are version 1", () => {
  assert.deepEqual({ ...COOK_SCORE_PARAMS }, { version: "cook_plan_score@1", shortWeight: 2, minWaves: 50, pilotDays: 14 });
});

test("both objects are frozen, so a change does not stick", () => {
  for (const p of [COOK_PLAN_PARAMS, COOK_SCORE_PARAMS]) assert.ok(Object.isFrozen(p));
  try { (COOK_PLAN_PARAMS as { leadMin: number }).leadMin = 99; } catch { /* strict mode throws; either way it must not stick */ }
  try { (COOK_SCORE_PARAMS as { minWaves: number }).minWaves = 1; } catch { /* same */ }
  assert.equal(COOK_PLAN_PARAMS.leadMin, 10);
  assert.equal(COOK_SCORE_PARAMS.minWaves, 50);
});

test("both versions are in the agreed form", () => {
  assert.match(COOK_PLAN_PARAMS.version, PARAMS_VERSION);
  assert.match(COOK_SCORE_PARAMS.version, PARAMS_VERSION);
});
