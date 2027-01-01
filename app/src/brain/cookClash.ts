// 5-S06: find the times the plan needs more pots on the fire than the kitchen has.
import type { IsoTime } from "./time";

/** from = startBy, to = readyBy. */
export type PotUse = { dishName: string; batches: number; from: IsoTime; to: IsoTime };
export type CookClash = { from: IsoTime; to: IsoTime; needs: number; limit: number; dishes: string[] };
export type CookClashes = { limitKnown: boolean; clashes: CookClash[] };

/** Cut time at every start and end. A piece that needs more than the limit is a clash. Touching clash pieces join. */
export function cookClashesOf(uses: PotUse[], limit: number | null): CookClashes {
  if (limit === null || !Number.isFinite(limit) || limit < 1) return { limitKnown: false, clashes: [] };
  const cuts = [...new Set(uses.flatMap((u) => [Date.parse(u.from), Date.parse(u.to)]))].sort((a, b) => a - b);
  const clashes: CookClash[] = [];
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = [cuts[i - 1], cuts[i]];
    const on = uses.filter((u) => Date.parse(u.from) < b && Date.parse(u.to) > a);
    const needs = on.reduce((n, u) => n + u.batches, 0);
    if (needs <= limit) continue;
    const from = new Date(a).toISOString();
    const last = clashes[clashes.length - 1];
    const joined = last && last.to === from ? last : null;
    const dishes = [...new Set([...(joined?.dishes ?? []), ...on.map((u) => u.dishName)])].sort();
    if (joined) Object.assign(joined, { to: new Date(b).toISOString(), needs: Math.max(joined.needs, needs), dishes });
    else clashes.push({ from, to: new Date(b).toISOString(), needs, limit, dishes });
  }
  return { limitKnown: true, clashes };
}
