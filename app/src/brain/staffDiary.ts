// 10-S13: the staff plan (10-S11) as one roster line in the diary (F2). Counts per hour only:
// never a staff id, a name or a phone. Shift gaps (10-S12) are for the screen, not the diary.
import { diaryLine, isDiaryRefused, type DecisionLine, type DiaryRefused } from "./diary";
import { diaryLineId } from "./diaryId";
import type { IsoTime, IstDay, SlotKey } from "./time";

export function staffDiaryLine(x: {
  now: IsoTime;
  kitchenId: string;
  day: IstDay;
  rows: readonly { slot: SlotKey; ordersExpected: number | null; staff: number }[];
  ruleVersion: string;
}): DecisionLine | DiaryRefused {
  const id = diaryLineId("roster", x.now, { kitchenId: x.kitchenId });
  if (isDiaryRefused(id)) return id;
  const ordersPerHour = Object.fromEntries(x.rows.map((r) => [r.slot, r.ordersExpected]));
  const staffPerHour = Object.fromEntries(x.rows.map((r) => [r.slot, r.staff]));
  return diaryLine({ id, kind: "roster", at: x.now, kitchenId: x.kitchenId, seen: { now: x.now, day: x.day, ordersPerHour }, ruleVersion: x.ruleVersion, chose: { staffPerHour } });
}
