// 5-S11: replay a cook plan params change on the six fixed days (5-S26) and score it (5-S10).
// The replay test of the meta-workflow rule: a params change ships only when this run is pasted in its commit.
import { cookPlan } from "./cookPlan";
import type { CookPlanParams, CookScoreParams } from "./cookPlan.params";
import { cookPlanScoreOf, type CookPlanScore, type CookWaveResult } from "./cookPlanScore";
import type { CookPlanDay } from "./golden/cookPlan.golden";

export type CookPlanReplay = { ruleVersion: string; mismatches: string[]; score: CookPlanScore };

export function cookPlanReplayOf(days: readonly CookPlanDay[], params: CookPlanParams, scoreParams: CookScoreParams): CookPlanReplay {
  const mismatches: string[] = [], rows: CookWaveResult[] = [];
  for (const day of days) {
    const { chose } = cookPlan(day.seen, params);
    if (JSON.stringify(chose) !== JSON.stringify(day.saved)) mismatches.push(day.name);
    for (const r of day.results) {
      const planned = chose.lines.find((l) => l.dishId === r.dishId && l.readyBy === r.readyBy)?.portions ?? 0;
      const smallestBatch = day.seen.dishes.find((d) => d.dishId === r.dishId)?.card?.smallestBatch ?? 0;
      rows.push({ planned, cooked: r.cooked, sold: r.sold, soldOutAt: r.soldOutAt, smallestBatch });
    }
  }
  return { ruleVersion: params.version, mismatches, score: cookPlanScoreOf(rows, scoreParams) };
}
