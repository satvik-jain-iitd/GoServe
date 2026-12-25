// Epic 6 (6-S26): the last count of a dish wins. A fix is one more line; the old line stays kept, the ledger uses the new one.
import type { WasteLine } from "./wasteLine";

const savedMs = (l: WasteLine) => { const t = Date.parse(l.savedAt ?? ""); return Number.isNaN(t) ? -Infinity : t; };

/** One line per kitchen, day, slot and dish: the one saved last; on a tie, the later one in the list. The input is not changed. */
export function wasteLatestLines(lines: readonly WasteLine[]): WasteLine[] {
  const kept = new Map<string, WasteLine>();
  for (const l of lines) {
    const key = `${l.kitchenId}|${l.day}|${l.slot}|${l.dishId}`;
    const old = kept.get(key);
    if (!old || savedMs(l) >= savedMs(old)) kept.set(key, l);
  }
  return [...kept.values()];
}
