// F4-S12: the scorecard for one decision at one kitchen, over India days from..to (both inside).
import type { DecisionKind, DecisionLine } from "./diary";
import type { LineScore } from "./scoreGuess";
import { istDayOf } from "./time";

export type Scorecard = {
  kind: DecisionKind; kitchenId: string; from: string; to: string; adviser: string | null;
  decisions: number; answered: number; judged: number;
  adviserCloser: number | "not_known"; ruleCloser: number | "not_known"; tie: number | "not_known";
  waiting: number; same: number; differ: number; days: number;
};

/** An answer came back in time: ok, or kept but low confidence. */
const answeredOf = (l: DecisionLine) => l.shadow?.chose.status === "ok" || l.shadow?.chose.status === "low_confidence";

/** `score` is scoreGuessLine, scoreLabelLine or scoreChoiceLine with its field. A choice that differs makes the closer counts not_known. */
export function scorecardOf(lines: DecisionLine[], q: { kind: DecisionKind; kitchenId: string; from: string; to: string }, score: (line: DecisionLine) => LineScore): Scorecard {
  const mine = lines.filter((l) => l.kind === q.kind && l.kitchenId === q.kitchenId && istDayOf(l.at) >= q.from && istDayOf(l.at) <= q.to);
  const first = mine.find((l) => l.shadow)?.shadow;
  const answered = mine.filter(answeredOf);
  const n = { judged: 0, adviser: 0, rule: 0, tie: 0, waiting: 0, same: 0, differ: 0 };
  for (const l of mine) {
    const s = score(l);
    if (s.result === "judged") {
      n.judged++;
      if (s.winner === "adviser" || s.winner === "rule" || s.winner === "tie") n[s.winner]++;
    } else if (s.result === "waiting" || s.result === "same" || s.result === "differ") n[s.result]++;
  }
  const known = n.differ === 0;
  return {
    kind: q.kind, kitchenId: q.kitchenId, from: q.from, to: q.to, adviser: first ? `${first.adviser}@${first.version}` : null,
    decisions: mine.length, answered: answered.length, judged: n.judged,
    adviserCloser: known ? n.adviser : "not_known", ruleCloser: known ? n.rule : "not_known", tie: known ? n.tie : "not_known",
    waiting: n.waiting, same: n.same, differ: n.differ, days: new Set(answered.map((l) => istDayOf(l.at))).size,
  };
}
