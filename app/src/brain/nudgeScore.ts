// 7-S09: the nudge scorer. Counts only nudge lines that chose to show; shown false is the silent watch (wouldNudge).
// An unanswered shown line counts as left after leftAfterMinutes (the rule of 7-S06). Rates are over shown; null when none.
// A later order is outside its window when delivered before its slot or after the slot's end.
import type { DecisionLine } from "./diary";
import type { NudgeParams } from "./nudge.params";
import type { NudgePeak } from "./nudgePeakShare";
import { minutesBetween, type IsoTime } from "./time";

export type NudgeLaterOrder = { deliverFrom: IsoTime; deliveredAt: IsoTime | null };
export type NudgeScore = {
  wouldNudge: number; shown: number; tookLater: number; tookNow: number; left: number; takeRate: number | null; leftRate: number | null;
  laterOrders: number; outsideWindow: number; peakShare: number | null;
};

const r2 = (x: number) => Math.round(x * 100) / 100;

export function nudgeScore(lines: DecisionLine[], later: NudgeLaterOrder[], peak: NudgePeak | null, now: IsoTime, params: NudgeParams): NudgeScore {
  let wouldNudge = 0, shown = 0, tookLater = 0, tookNow = 0, left = 0;
  for (const l of lines) {
    if (l.kind !== "nudge" || l.chose.show !== true) continue;
    if (l.chose.shown !== true) { wouldNudge++; continue; }
    shown++;
    const answer = l.outcome?.answer ?? (minutesBetween(l.at, now) >= params.leftAfterMinutes ? "left" : null);
    if (answer === "took_later") tookLater++;
    else if (answer === "took_now") tookNow++;
    else if (answer === "left") left++;
  }
  const outsideWindow = later.filter((o) => {
    if (!o.deliveredAt) return false;
    const m = minutesBetween(o.deliverFrom, o.deliveredAt);
    return m < 0 || m > params.slotMinutes;
  }).length;
  return {
    wouldNudge, shown, tookLater, tookNow, left,
    takeRate: shown ? r2(tookLater / shown) : null, leftRate: shown ? r2(left / shown) : null,
    laterOrders: later.length, outsideWindow, peakShare: peak?.share ?? null,
  };
}
