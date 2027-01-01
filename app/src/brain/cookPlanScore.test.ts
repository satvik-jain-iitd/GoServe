import { test } from "node:test";
import assert from "node:assert/strict";
import { COOK_SCORE_PARAMS } from "./cookPlan.params";
import { cookPlanScoreOf, type CookWaveResult } from "./cookPlanScore";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const row = (planned: number, cooked: number, sold: number, soldOutAt: string | null = null): CookWaveResult =>
  ({ planned, cooked, sold, soldOutAt, smallestBatch: 10 });

test("plan 60, cook 80, sold 52: both left over, none short", () => {
  const s = cookPlanScoreOf([row(60, 80, 52)], COOK_SCORE_PARAMS);
  assert.equal(s.plan.left, 8); assert.equal(s.plan.short, 0);
  assert.equal(s.cook.left, 28); assert.equal(s.cook.short, 0);
});

test("plan 40, cook 60, sold 55, shortWeight 2: plan costs 30, cook costs 5", () => {
  const s = cookPlanScoreOf([row(40, 60, 55)], { ...COOK_SCORE_PARAMS, shortWeight: 2 });
  assert.deepEqual(s.plan, { left: 0, short: 15, cost: 30, per100: 75 });
  assert.deepEqual(s.cook, { left: 5, short: 0, cost: 5, per100: 5 / 60 * 100 });
});

test("a sold out wave is capped and left out", () => {
  const s = cookPlanScoreOf([row(30, 40, 40, at("13:10"))], COOK_SCORE_PARAMS);
  assert.equal(s.capped, 1); assert.equal(s.scored, 0); assert.equal(s.waves, 1);
  assert.equal(s.plan.cost, 0); assert.equal(s.cook.cost, 0); assert.equal(s.followRate, 0);
});

test("the follow rate counts waves cooked within one smallest batch of the plan", () => {
  const rows = [...Array(7)].map(() => row(40, 50, 45)).concat([...Array(3)].map(() => row(40, 70, 45)));
  assert.equal(cookPlanScoreOf(rows, COOK_SCORE_PARAMS).followRate, 0.7);
});

test("no rows: every number is 0, no NaN", () => {
  const s = cookPlanScoreOf([], COOK_SCORE_PARAMS);
  const nums = [s.waves, s.scored, s.capped, s.followRate, ...Object.values(s.plan), ...Object.values(s.cook)];
  assert.ok(nums.every((n) => n === 0), JSON.stringify(s));
});

test("a score names its numbers", () => {
  assert.equal(cookPlanScoreOf([], COOK_SCORE_PARAMS).version, "cook_plan_score@1");
});
