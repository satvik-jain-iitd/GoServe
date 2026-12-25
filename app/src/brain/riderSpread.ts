// 4-S19: trips spread, so speed cannot hide unfairness. How often each rider was named, and the gap between most and fewest.
import type { RiderChoice } from "./riderChoice";

/** "none" and a missing second answer are not riders and are not counted. */
export function riderSpread(choices: RiderChoice[], who: "pick" | "second"): { counts: Record<string, number>; gap: number } {
  const counts: Record<string, number> = {};
  for (const c of choices) {
    const id = who === "pick" ? c.pick : c.second?.riderId;
    if (id && id !== "none") counts[id] = (counts[id] ?? 0) + 1;
  }
  const n = Object.values(counts);
  return { counts, gap: n.length > 1 ? Math.max(...n) - Math.min(...n) : 0 };
}
