// 9-S08: a day-one band of orders per day for one place. Looks count as a share of an ask. It reads no clock;
// `now` is kept so the diary line has it. The Decide shape of F2, written out.
import type { IsoTime } from "./time";
import type { NextKitchenParams } from "./nextKitchen.params";

/** place is the place id. */
export type NextKitchenBandSeen = { now: IsoTime; place: string; askers: number; lookedNotAsked: number };
export type NextKitchenBandChose = { people: number; lo: number; mid: number; hi: number; note: "no demand seen" | "too few to trust" | null };

const r2 = (x: number) => Math.round(x * 100) / 100;

export function nextKitchenBand(seen: NextKitchenBandSeen, p: NextKitchenParams): { chose: NextKitchenBandChose; ruleVersion: string } {
  const people = seen.askers + (seen.lookedNotAsked * p.lookWeight) / p.askWeight;
  const perDay = (rate: number) => r2((people * rate * p.ordersPerCustomer) / p.firstDays);
  const note = people === 0 ? "no demand seen" : people < p.minPeopleToTrust ? "too few to trust" : null;
  return { chose: { people: r2(people), lo: perDay(p.rateLow), mid: perDay(p.rateMid), hi: perDay(p.rateHigh), note }, ruleVersion: p.version };
}
