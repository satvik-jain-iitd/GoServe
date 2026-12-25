// F4-S08: run a golden set through the rule and an adviser, so a model shows its quality on paper first.
// A set lives at golden/<idea>.golden.ts. Every hand-written case has madeUp: true (architecture.md 7).
import type { Adviser } from "./adviser";
import type { AdviserCard } from "./adviserCard";
import type { DecisionKind } from "./diary";

export type GoldenCase<S, C> = { id: string; seen: S; want: C; madeUp: boolean; note?: string };
export type GoldenSet<S, C> = { kind: DecisionKind; version: string; cases: GoldenCase<S, C>[] };
export type GoldenReport = { cases: number; ruleScore: number; adviserScore: number; ahead: number; noAnswer: number; pass: boolean; why: string };

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Asks the adviser once per case, in order, with no time limit. No answer or a throw is wrong. */
export async function goldenRun<S, C>(
  set: GoldenSet<S, C>,
  rule: (seen: S) => C,
  adviser: Adviser<S, C>,
  same: (a: C, b: C) => boolean,
  card: Pick<AdviserCard, "min_quality_score">,
): Promise<GoldenReport> {
  if (set.cases.length === 0) throw new Error("empty golden set");
  let ruleRight = 0, adviserRight = 0, noAnswer = 0;
  for (const c of set.cases) {
    if (same(rule(c.seen), c.want)) ruleRight++;
    let a: C | null = null;
    try { a = await adviser.advise(c.seen); } catch { a = null; }
    if (a === null || a === undefined) noAnswer++;
    else if (same(a, c.want)) adviserRight++;
  }
  const n = set.cases.length, ruleScore = round2(ruleRight / n), adviserScore = round2(adviserRight / n);
  const ahead = round2(adviserScore - ruleScore), floor = card.min_quality_score;
  const why = adviserScore < floor ? `fail: ${adviserScore.toFixed(2)} is under ${floor.toFixed(2)}` : ahead > 0 ? "" : "fail: not ahead of the rule";
  return { cases: n, ruleScore, adviserScore, ahead, noAnswer, pass: why === "", why };
}
