import { test } from "node:test";
import assert from "node:assert/strict";
import { COOK_PLAN_PARAMS, COOK_SCORE_PARAMS } from "./cookPlan.params";
import { cookPlanReplayOf } from "./cookPlanReplay";
import { COOK_PLAN_DAYS, type CookPlanDay } from "./golden/cookPlan.golden";

test("with today's params every fixed day gives its saved plan", () => {
  const r = cookPlanReplayOf(COOK_PLAN_DAYS, COOK_PLAN_PARAMS, COOK_SCORE_PARAMS);
  assert.deepEqual(r.mismatches, []);
  assert.equal(r.ruleVersion, "cook_plan_waves@1");
  assert.equal(r.score.waves, 9);
  assert.equal(r.score.capped, 1);
});

test("a bigger buffer never has less left over", () => {
  const A = cookPlanReplayOf(COOK_PLAN_DAYS, { ...COOK_PLAN_PARAMS, version: "cook_plan_waves@0", safetyShare: 0.1 }, COOK_SCORE_PARAMS);
  const B = cookPlanReplayOf(COOK_PLAN_DAYS, { ...COOK_PLAN_PARAMS, version: "cook_plan_waves@0", safetyShare: 0.25 }, COOK_SCORE_PARAMS);
  for (const r of [A, B]) for (const k of ["left", "short"] as const) assert.equal(typeof r.score.plan[k], "number");
  assert.equal(typeof A.score.capped, "number");
  assert.ok(B.score.plan.left >= A.score.plan.left, `${B.score.plan.left} < ${A.score.plan.left}`);
});

test("a changed saved line is a mismatch for that day only", () => {
  const days: CookPlanDay[] = COOK_PLAN_DAYS.map((d) => d.name !== "rush" ? d
    : { ...d, saved: { ...d.saved, lines: d.saved.lines.map((l, i) => (i === 0 ? { ...l, portions: l.portions + 20 } : l)) } });
  assert.deepEqual(cookPlanReplayOf(days, COOK_PLAN_PARAMS, COOK_SCORE_PARAMS).mismatches, ["rush"]);
});

test("a result with no new line counts planned 0, so it is short", () => {
  const quiet = COOK_PLAN_DAYS[0];
  const day: CookPlanDay = { ...quiet, results: [...quiet.results, { dishId: "d-dal", readyBy: "2026-12-12T09:00:00.000Z", sold: 5, cooked: 10, soldOutAt: null }] };
  const r = cookPlanReplayOf([day], COOK_PLAN_PARAMS, COOK_SCORE_PARAMS);
  assert.equal(r.score.scored, 2);
  assert.equal(r.score.plan.short, 5);
});
