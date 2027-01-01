// A1-S10: two plain lines for the morning page (F5 shows them). Only bill and place lines count; looks and asks never do.
import { LOST_DEMAND_KINDS, type LostDemandKind } from "./lostDemand";
import type { LostDemandMarked } from "./lostDemandRecovered";
import type { IsoTime } from "./time";

const LOST_DEMAND_WORDS: Readonly<Record<LostDemandKind, string>> = Object.freeze({
  sold_out: "sold out", kitchen_closed: "closed", not_served: "outside the area", too_busy: "too busy", paused: "paused", day_cap: "over the day limit",
});

/** "1:10 pm" on the India clock (a fixed shift of 330 minutes), written like openingClock in api-client liveOrder.ts. */
const lostDemandClock = (at: IsoTime): string => {
  const d = new Date(Date.parse(at) + 330 * 60_000);
  const h = d.getUTCHours(), m = d.getUTCMinutes();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

export function lostDemandMorning(x: { lines: readonly LostDemandMarked[] | null; dishNames: Readonly<Record<string, string>>; soldOutFrom: Readonly<Record<string, IsoTime>> }): string[] {
  if (x.lines === null) return ["Lost demand is not recorded yet."];
  const refused = x.lines.filter((l) => l.stage === "bill" || l.stage === "place");
  if (refused.length === 0) return ["No order was turned away."];
  const parts = LOST_DEMAND_KINDS
    .map((k) => [k, refused.filter((l) => l.kind === k).length] as const)
    .filter(([, c]) => c > 0)
    .map(([k, c]) => `${c} ${LOST_DEMAND_WORDS[k]}`);
  const out = [`${refused.length} ${refused.length === 1 ? "order" : "orders"} we could not take: ${parts.join(", ")}.`];

  const perDish = new Map<string, LostDemandMarked[]>();
  for (const l of refused) if (l.kind === "sold_out") for (const d of l.dishes) perDish.set(d.id, [...(perDish.get(d.id) ?? []), l]);
  const top = [...perDish.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  const from = top && x.soldOutFrom[top[0]];
  if (top && from) {
    const after = top[1].filter((l) => Date.parse(l.at) >= Date.parse(from)).length;
    if (after > 0) out.push(`${x.dishNames[top[0]] ?? top[0]} ran out at ${lostDemandClock(from)}. ${after} ${after === 1 ? "person" : "people"} asked after that.`);
  }
  return out;
}
