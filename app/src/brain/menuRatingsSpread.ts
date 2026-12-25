// 11-S20: each order's food score given once to every dish of that order, and the kitchen's average per order.
import { mean } from "./stats";
import type { IsoTime } from "./time";

export type MenuRatingRow = { orderId: string; kitchenId: string; ratedAt: IsoTime; foodScore: number; comment: string | null; dishIds: string[] };

/** A score from 1 to 5 counts; any other is left out of both answers. kitchenAvg is to 2 places, null with no score. */
export function menuRatingsSpread(rows: readonly MenuRatingRow[]): { byDish: Record<string, number[]>; kitchenAvg: number | null } {
  const byDish: Record<string, number[]> = {};
  const scores: number[] = [];
  for (const r of rows) {
    if (!(r.foodScore >= 1 && r.foodScore <= 5)) continue;
    scores.push(r.foodScore);
    for (const d of new Set(r.dishIds)) (byDish[d] ??= []).push(r.foodScore);
  }
  const avg = mean(scores);
  return { byDish, kitchenAvg: avg === null ? null : Math.round(avg * 100) / 100 };
}
