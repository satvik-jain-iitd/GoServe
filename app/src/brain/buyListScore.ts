// 10-S14: the scorer for the buy list: short days and money left on the shelf above the cover days.
// One ruler: the golden run (10-S22) and the pilot (10-S19) use this same scorer.
import type { AutopilotParams } from "./autopilot.params";
import type { IstDay } from "./time";

/** Base units. had = on the shelf that day after buys arrived; used = what the kitchen needed. */
export type BuyListScoreRow = { day: IstDay; item: string; had: number; used: number; usePerDay: number; pricePerBase: number };
export type BuyListScore = { rows: number; shortDays: number; overPaise: number; overRupees: number };

export function buyListScore(rows: readonly BuyListScoreRow[], params: AutopilotParams): BuyListScore {
  let shortDays = 0;
  let overPaise = 0;
  for (const r of rows) {
    if (r.had < r.used) shortDays += 1;
    const left = Math.max(0, r.had - r.used);
    overPaise += Math.max(0, left - params.coverDays * r.usePerDay) * r.pricePerBase;
  }
  return { rows: rows.length, shortDays, overPaise, overRupees: overPaise / 100 };
}
