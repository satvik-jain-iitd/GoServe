// 3-S05: how much longer a kitchen's roads are than the straight line, learned from its own rides.
// null when too few rides: the caller then uses params.detour. No position is read, only two lengths.
import type { PromiseParams } from "./promise.params";
import { median } from "./stats";

/** pathM from F1 rideSummary; straightM worked out on the server. */
export type PromiseRide = { pathM: number | null; straightM: number | null };

export function promiseStretch(rides: readonly PromiseRide[], params: PromiseParams): number | null {
  const ratios: number[] = [];
  for (const r of rides) {
    if (r.pathM == null || r.straightM == null || r.straightM < params.stretchMinStraightM) continue;
    const s = r.pathM / r.straightM;
    if (s >= params.stretchLow && s <= params.stretchHigh) ratios.push(s);
  }
  if (ratios.length < params.minOrders) return null;
  return Math.round((median(ratios) as number) * 100) / 100;
}
