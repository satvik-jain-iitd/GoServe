// 7-S06: a nudge and its answer, as a diary line (F2's diaryLine, diaryGuard, diaryWithOutcome).
// `shown` false is the silent watch. No answer after leftAfterMinutes counts as left, dated line.at + leftAfterMinutes.
import { diaryLine, isDiaryRefused, type Decision, type DecisionLine, type DiaryRefused } from "./diary";
import { diaryGuard } from "./diaryGuard";
import { diaryWithOutcome } from "./diaryOutcome";
import type { NudgeChose, NudgeSeen } from "./nudge";
import type { NudgeParams } from "./nudge.params";
import { minutesBetween, type IsoTime } from "./time";

export type NudgeAnswer = { answer: "took_later" | "took_now"; orderId: string };

export function nudgeLine(id: string, seen: NudgeSeen, d: Decision<NudgeChose>, shown: boolean): DecisionLine | DiaryRefused {
  const line = diaryLine({ id, kind: "nudge", at: seen.now, kitchenId: seen.kitchenId, seen, ruleVersion: d.ruleVersion, chose: { ...d.chose, shown } });
  if (isDiaryRefused(line)) return line;
  const problems = diaryGuard(line);
  return problems.length ? { refused: problems.join(",") } : line;
}

export function nudgeAnswer(line: DecisionLine, answer: NudgeAnswer | null, now: IsoTime, params: NudgeParams): DecisionLine | DiaryRefused | null {
  if (answer) return diaryWithOutcome(line, answer, now);
  if (minutesBetween(line.at, now) < params.leftAfterMinutes) return null;
  return diaryWithOutcome(line, { answer: "left" }, new Date(Date.parse(line.at) + params.leftAfterMinutes * 60_000).toISOString());
}
