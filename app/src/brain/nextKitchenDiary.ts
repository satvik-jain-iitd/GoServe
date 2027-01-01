// 9-S10: the day-one band of a candidate place as a diary line (architecture.md 4.3: a forecast line has no orderId).
// One line a day per place: the id is fixed by the India day, not the minute (so not diaryLineId, F2-S03).
// The place is named by its id only; no kitchenId, because the place has no kitchen yet.
import { diaryLine, type DecisionLine, type DiaryRefused } from "./diary";
import type { NextKitchenBandChose, NextKitchenBandSeen } from "./nextKitchenBand";
import { istDayOf } from "./time";

export function nextKitchenDiaryLine(seen: NextKitchenBandSeen, pins: readonly string[], band: { chose: NextKitchenBandChose; ruleVersion: string }): DecisionLine | DiaryRefused {
  const { lo, mid, hi, note } = band.chose;
  return diaryLine({
    id: `forecast:place:${seen.place}:${istDayOf(seen.now)}`,
    kind: "forecast",
    at: seen.now,
    seen: { now: seen.now, place: seen.place, pins: [...pins], people: band.chose.people, askers: seen.askers, lookedNotAsked: seen.lookedNotAsked },
    ruleVersion: band.ruleVersion,
    chose: { lo, mid, hi, note },
  });
}
