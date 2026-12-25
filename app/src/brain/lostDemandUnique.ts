// A1-S03: repeat tries by one person for one kitchen and kind, close in time, are one lost order.
import { LOST_DEMAND_STAGES, type LostDemandDish, type LostDemandLine } from "./lostDemand";
import type { LostDemandParams } from "./lostDemand.params";
import { minutesBetween } from "./time";

/** Sorted by time. A group starts at its first line; a line joins it when it comes less than sameAskMin later. A line with no `who` stays alone. */
export function lostDemandUnique(lines: readonly LostDemandLine[], p: LostDemandParams): LostDemandLine[] {
  const sorted = [...lines].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const open = new Map<string, LostDemandLine>();
  const out: LostDemandLine[] = [];
  for (const l of sorted) {
    const key = l.who ? `${l.who}|${l.kitchenId ?? ""}|${l.kind}` : null;
    const g = key === null ? undefined : open.get(key);
    if (g && minutesBetween(g.at, l.at) < p.sameAskMin) {
      if (LOST_DEMAND_STAGES.indexOf(l.stage) > LOST_DEMAND_STAGES.indexOf(g.stage)) g.stage = l.stage;
      g.dishes = joinDishes(g.dishes, l.dishes);
      continue;
    }
    const copy: LostDemandLine = { ...l, dishes: l.dishes.map((d) => ({ ...d })) };
    if (key !== null) open.set(key, copy);
    out.push(copy);
  }
  return out;
}

const joinDishes = (a: LostDemandDish[], b: LostDemandDish[]): LostDemandDish[] => {
  const out = a.map((d) => ({ ...d }));
  for (const d of b) {
    const same = out.find((x) => x.id === d.id);
    if (same) same.qty = Math.max(same.qty, d.qty);
    else out.push({ ...d });
  }
  return out;
};
