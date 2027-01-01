// F2-S10: fill the outcome of a line from the facts of its order. outcomeAt is the time the order ended, not the time of the fill.
import { DIARY_ISO, isDiaryRefused, type DecisionLine, type DiaryOrderFacts } from "./diary";
import { diaryWithOutcome } from "./diaryOutcome";
import { orderEndOutcome } from "./orderEndOutcome";
import { readyTimeOutcome } from "./readyTimeOutcome";
import { riderChoiceOutcome } from "./riderChoiceOutcome";

function outcomeOf(line: DecisionLine, facts: DiaryOrderFacts): Record<string, unknown> | null {
  switch (line.kind) {
    case "rider_choice": return riderChoiceOutcome(line.chose, facts);
    case "promise":
    case "kitchen_pick": return orderEndOutcome(facts);
    case "ready_time": return readyTimeOutcome(line.chose, facts);
    default: return null;
  }
}

export function diaryFill(line: DecisionLine, facts: DiaryOrderFacts): DecisionLine {
  if (line.orderId !== facts.orderId) return line;
  const end = facts.deliveredAt ?? facts.cancelledAt;
  if (!end || !DIARY_ISO.test(end)) return line;
  const outcome = outcomeOf(line, facts);
  if (!outcome) return line;
  const filled = diaryWithOutcome(line, outcome, new Date(end).toISOString());
  return isDiaryRefused(filled) ? line : filled;
}
