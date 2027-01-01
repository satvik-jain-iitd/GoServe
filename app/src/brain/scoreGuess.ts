// F4-S09: score a number guess against what really happened. Closer wins, not "agreed".
import type { DecisionLine } from "./diary";

/** One line's score. S09 scores numbers; labels (S10) and choices (S11) reuse this shape. */
export type LineScore = {
  result: "judged" | "waiting" | "no_shadow" | "no_answer" | "same" | "differ";
  winner?: "rule" | "adviser" | "tie" | "not_known";
  ruleMiss?: number;
  adviserMiss?: number;
  ruleRight?: boolean;
  adviserRight?: boolean;
  confidence?: number;
  day?: string;
};

const num = (o: Record<string, unknown> | undefined, field: string): number | null => {
  const v = o?.[field];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
};

/** A decide line keeps the rule's own answer in chose.ruleChose; the rule is judged on that. */
export function scoreGuessLine(line: DecisionLine, field: string): LineScore {
  if (!line.shadow) return { result: "no_shadow" };
  if (line.shadow.chose.status !== "ok") return { result: "no_answer" };
  const ruleChose = line.chose.ruleChose;
  const rule = num(ruleChose && typeof ruleChose === "object" ? (ruleChose as Record<string, unknown>) : line.chose, field);
  const adviser = num(line.shadow.chose, field);
  const real = num(line.outcome, field);
  if (rule === null || adviser === null || real === null) return { result: "waiting" };
  const ruleMiss = Math.abs(rule - real), adviserMiss = Math.abs(adviser - real);
  return { result: "judged", ruleMiss, adviserMiss, winner: ruleMiss === adviserMiss ? "tie" : adviserMiss < ruleMiss ? "adviser" : "rule" };
}
