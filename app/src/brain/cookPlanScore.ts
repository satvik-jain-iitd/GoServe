// 5-S10: score the plan, and the cook's own count, against what sold. A wave that sold out is capped:
// its real demand is not known, so it is left out of every total.
import type { CookScoreParams } from "./cookPlan.params";
import type { IsoTime } from "./time";

export type CookWaveResult = { planned: number; cooked: number; sold: number; soldOutAt: IsoTime | null; smallestBatch: number };
/** cost = left + shortWeight x short; per100 = cost per 100 portions of that side, 0 when it made 0. */
export type CookSideScore = { left: number; short: number; cost: number; per100: number };
export type CookPlanScore = { version: string; waves: number; scored: number; capped: number; plan: CookSideScore; cook: CookSideScore; followRate: number };

function sideOf(rows: CookWaveResult[], side: (r: CookWaveResult) => number, shortWeight: number): CookSideScore {
  let left = 0, short = 0, made = 0;
  for (const r of rows) {
    left += Math.max(0, side(r) - r.sold);
    short += Math.max(0, r.sold - side(r));
    made += side(r);
  }
  const cost = left + shortWeight * short;
  return { left, short, cost, per100: made > 0 ? (cost / made) * 100 : 0 };
}

export function cookPlanScoreOf(rows: CookWaveResult[], params: CookScoreParams): CookPlanScore {
  const scored = rows.filter((r) => r.soldOutAt === null);
  const followed = scored.filter((r) => Math.abs(r.cooked - r.planned) <= r.smallestBatch).length;
  return {
    version: params.version,
    waves: rows.length,
    scored: scored.length,
    capped: rows.length - scored.length,
    plan: sideOf(scored, (r) => r.planned, params.shortWeight),
    cook: sideOf(scored, (r) => r.cooked, params.shortWeight),
    followRate: scored.length ? followed / scored.length : 0,
  };
}
