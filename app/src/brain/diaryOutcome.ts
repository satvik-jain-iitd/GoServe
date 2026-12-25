// F2-S06: an outcome is set once. The answer is a new line; the given line is never changed.
import { DIARY_ISO, type DecisionLine, type DiaryRefused } from "./diary";

export function diaryWithOutcome(line: DecisionLine, outcome: Record<string, unknown>, outcomeAt: string): DecisionLine | DiaryRefused {
  if (line.outcome !== undefined || line.outcomeAt !== undefined) return { refused: "outcome_already_set" };
  if (!DIARY_ISO.test(outcomeAt)) return { refused: "at_not_iso" };
  if (Date.parse(outcomeAt) < Date.parse(line.at)) return { refused: "outcome_before_decision" };
  return { ...line, outcome: JSON.parse(JSON.stringify(outcome)), outcomeAt };
}
