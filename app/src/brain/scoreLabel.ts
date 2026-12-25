// F4-S10: score a label guess (late or not, a risk word) against what really happened.
import type { DecisionLine } from "./diary";
import type { LineScore } from "./scoreGuess";

/** Same order of checks as scoreGuessLine. A decide line is judged on chose.ruleChose. */
export function scoreLabelLine(line: DecisionLine, field: string): LineScore {
  if (!line.shadow) return { result: "no_shadow" };
  const sc = line.shadow.chose;
  if (sc.status !== "ok") return { result: "no_answer" };
  const rc = line.chose.ruleChose;
  const rule = (rc && typeof rc === "object" ? (rc as Record<string, unknown>) : line.chose)[field];
  const adviser = sc[field], real = line.outcome?.[field];
  if (rule === undefined || adviser === undefined || real === undefined) return { result: "waiting" };
  const ruleRight = rule === real, adviserRight = adviser === real;
  const s: LineScore = { result: "judged", ruleRight, adviserRight, winner: ruleRight === adviserRight ? "tie" : adviserRight ? "adviser" : "rule" };
  if (typeof sc.confidence === "number") s.confidence = sc.confidence; // F4-S14 reads it
  return s;
}
