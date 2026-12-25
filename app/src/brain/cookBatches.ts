// 5-S04: turn one wave's forecast into whole batches the pots can make, with the safety share on top.
import type { CookCard } from "./cookCard";
import type { CookPlanParams } from "./cookPlan.params";

export type CookBatches = { portions: number; batches: number[]; small: boolean };

/** Whole portions with the safety share. Rounded to 6 places first, so 30 x 1.1 is 33, not 34. Not finite or 0 or less: 0. */
export function cookNeedOf(forecast: number, params: CookPlanParams): number {
  if (!Number.isFinite(forecast) || forecast <= 0) return 0;
  return Math.ceil(Number((forecast * (1 + params.safetyShare)).toFixed(6)));
}

/** Full batches, then the rest: up to smallestBatch adds one smallest batch, more adds one full batch.
 * small: the pot makes more than smallRatio times the forecast. */
export function cookBatchesOf(forecast: number, card: Pick<CookCard, "portionsPerBatch" | "smallestBatch">, params: CookPlanParams): CookBatches {
  const need = cookNeedOf(forecast, params);
  const per = card.portionsPerBatch, least = card.smallestBatch;
  if (need === 0 || per === null || least === null || !(per >= 1) || !(least >= 1)) return { portions: 0, batches: [], small: false };
  const full = Math.floor(need / per);
  const rest = need - full * per;
  const batches: number[] = Array(full).fill(per);
  if (rest > 0) batches.push(rest <= least ? least : per);
  const portions = batches.reduce((a, b) => a + b, 0);
  return { portions, batches, small: portions > params.smallRatio * forecast };
}
