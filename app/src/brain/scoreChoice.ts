// F4-S11: score a choice honestly: same or different, never a made-up winner.
// Our rule is fixed, so the logs cannot judge the pick we did not send (arXiv 2603.21485).
// Web origin/main d7bd1305: ops/n8n/order/code/score_summary.js counts agreed, never who was right.
import type { DecisionLine } from "./diary";
import type { LineScore } from "./scoreGuess";

/** Never reads line.outcome. A decide line compares against chose.ruleChose. */
export function scoreChoiceLine(line: DecisionLine, field: string): LineScore {
  if (!line.shadow) return { result: "no_shadow" };
  if (line.shadow.chose.status !== "ok") return { result: "no_answer" };
  const rc = line.chose.ruleChose;
  const rule = (rc && typeof rc === "object" ? (rc as Record<string, unknown>) : line.chose)[field];
  return rule === line.shadow.chose[field] ? { result: "same" } : { result: "differ", winner: "not_known" };
}
