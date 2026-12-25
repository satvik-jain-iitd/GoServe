// A1-S04: was the demand lost, or did it only move? An order by the same person soon after the refusal means it moved.
import type { LostDemandLine } from "./lostDemand";
import type { LostDemandParams } from "./lostDemand.params";
import { minutesBetween, type IsoTime } from "./time";

/** An order of the day, with the same short `who` code the lines carry. No name, no address. */
export type LostDemandOrder = { who: string; kitchenId: string; at: IsoTime; dishIds: string[] };
export type LostDemandMarked = LostDemandLine & { kitchenRecovered: boolean; dishRecovered: boolean };

/** An order counts when it is by the same person, at or after the line, within recoverMin, at the same kitchen (any kitchen when the line has none). */
export function lostDemandRecovered(lines: readonly LostDemandLine[], orders: readonly LostDemandOrder[], p: LostDemandParams): LostDemandMarked[] {
  return lines.map((l) => {
    const later = orders.filter((o) => {
      if (!l.who || o.who !== l.who) return false;
      if (l.kitchenId !== null && o.kitchenId !== l.kitchenId) return false;
      const m = minutesBetween(l.at, o.at);
      return m >= 0 && m <= p.recoverMin;
    });
    const dishRecovered = later.some((o) => l.dishes.some((d) => o.dishIds.includes(d.id)));
    return { ...l, kitchenRecovered: later.length > 0, dishRecovered };
  });
}
