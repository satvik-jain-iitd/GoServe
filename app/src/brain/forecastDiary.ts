// 1-S16: each evening's forecast as a diary line (architecture.md 4.3: a line with no orderId carries seen.slot),
// and the real demand as its outcome, set once at the end of the slot.
import { diaryLine, type Decision, type DecisionLine, type DiaryRefused } from "./diary";
import { diaryLineId } from "./diaryId";
import { diaryWithOutcome } from "./diaryOutcome";
import type { ForecastDemandRow } from "./forecastDemand";
import type { ForecastChose } from "./forecastLastWeek";
import { slotOf, type ForecastOf, type IsoTime, type SlotKey } from "./time";

export type ForecastDiaryInput = { kitchenId: string; slot: SlotKey; of: ForecastOf; at: IsoTime; paramsVersion: string };

export function forecastDiaryLine(d: Decision<ForecastChose>, x: ForecastDiaryInput): DecisionLine | DiaryRefused {
  const base = diaryLineId("forecast", x.at, { kitchenId: x.kitchenId });
  if (typeof base !== "string") return base;
  const c = d.chose;
  const seen: Record<string, unknown> = { slot: x.slot, of: x.of, params: x.paramsVersion };
  let chose: Record<string, unknown>;
  if ("mid" in c) {
    seen.used = c.used;
    seen.left = c.left;
    chose = { mid: c.mid, lo: c.lo, hi: c.hi, days: c.days };
  } else chose = { ...c };
  if (c.special !== undefined) {
    seen.special = c.special;
    chose.special = c.special;
    chose.label = c.label;
  }
  return diaryLine({ id: `${base}:${x.slot}:${x.of}`, kind: "forecast", at: x.at, kitchenId: x.kitchenId, seen, ruleVersion: d.ruleVersion, chose });
}

/** An unknown demand still goes in as { demand: null, mark: 'unknown' }: the scorer drops it. */
export function forecastDiaryOutcome(line: DecisionLine, real: ForecastDemandRow): DecisionLine | DiaryRefused {
  return diaryWithOutcome(line, { demand: real.demand, mark: real.mark }, slotOf(real.slot).to);
}
