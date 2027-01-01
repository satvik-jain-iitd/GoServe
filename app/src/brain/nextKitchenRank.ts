// 9-S07: rank the candidate places: score first, then the cheaper rent per point, then the name.
import type { NextKitchenPlaceScore } from "./nextKitchenPlaceScore";

export type NextKitchenRanked = NextKitchenPlaceScore & { rank: number; rentPerPointPaise: number | null };

/** A score of 0 has no rent per point (null), never a divide by zero. The input list is not changed. */
export function nextKitchenRank(places: readonly NextKitchenPlaceScore[]): NextKitchenRanked[] {
  const rpp = (x: NextKitchenPlaceScore) => (x.score > 0 ? Math.round(x.rentPaise / x.score) : null);
  return places
    .map((x) => ({ ...x, rank: 0, rentPerPointPaise: rpp(x) }))
    .sort((a, b) => b.score - a.score
      || (a.rentPerPointPaise ?? Infinity) - (b.rentPerPointPaise ?? Infinity)
      || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map((x, i) => ({ ...x, rank: i + 1 }));
}
