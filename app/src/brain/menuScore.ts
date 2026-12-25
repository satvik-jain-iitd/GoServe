// 11-S06: a fair food score (the IMDb weighted rating): few ratings lean on the kitchen average.
import type { MenuParams } from "./menu.params";

const okRating = (r: number) => Number.isInteger(r) && r >= 1 && r <= 5;

/** (sum + priorWeight x kitchenAvg) / (count + priorWeight), to 2 places. A rating not a whole 1 to 5 is skipped and listed. */
export function menuFoodScoreOf(ratings: readonly number[], kitchenAvg: number, params: MenuParams): { score: number; ratings: number; badLines: number[] } {
  const good = ratings.filter(okRating);
  const badLines = ratings.filter((r) => !okRating(r));
  const sum = good.reduce((s, r) => s + r, 0);
  const score = Math.round(((sum + params.priorWeight * kitchenAvg) / (good.length + params.priorWeight)) * 100) / 100;
  return { score, ratings: good.length, badLines };
}
