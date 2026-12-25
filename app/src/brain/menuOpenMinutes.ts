// 11-S19: the minutes a dish could really be bought, over the kitchen's open slots, less its sold-out time.
import { lostDemandOpenMinutes } from "./lostDemandOpenMinutes";
import { istDayOf, type IsoTime } from "./time";

type Span = { from: IsoTime; to: IsoTime };

/** Adds the open minutes of every slot. A day counts only when some minute of it was open. */
export function menuOpenMinutesOf(openSlots: readonly Span[], soldOut: readonly Span[]): { minutes: number; days: number } {
  let minutes = 0;
  const days = new Set<string>();
  for (const slot of openSlots) {
    const { openMin } = lostDemandOpenMinutes(slot, soldOut);
    if (openMin <= 0) continue;
    minutes += openMin;
    days.add(istDayOf(slot.from));
  }
  return { minutes, days: days.size };
}
