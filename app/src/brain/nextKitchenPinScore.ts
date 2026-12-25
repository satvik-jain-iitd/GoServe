// 9-S04: the demand score of one pin. An ask weighs more than a look; newer days count more. Time comes in as `now`.
import type { NextKitchenParams } from "./nextKitchen.params";
import type { NextKitchenPinDay } from "./nextKitchenPinDays";
import { istDayOf, type IsoTime } from "./time";

const NEXT_KITCHEN_DAY_MS = 86_400_000;

/** The sum over the pin's rows, rounded to 2 decimals. A future day counts as today. */
export function nextKitchenPinScore(days: readonly NextKitchenPinDay[], now: IsoTime, p: NextKitchenParams): number {
  const today = Date.parse(`${istDayOf(now)}T00:00:00+05:30`);
  let sum = 0;
  for (const d of days) {
    const age = Math.max(0, (today - Date.parse(`${d.day}T00:00:00+05:30`)) / NEXT_KITCHEN_DAY_MS);
    if (!(age <= p.lookBackDays)) continue;
    sum += (d.lookedNotAsked * p.lookWeight + d.askers * p.askWeight) * 0.5 ** (age / p.halfLifeDays);
  }
  return Math.round(sum * 100) / 100;
}
