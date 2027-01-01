// A6-S11: the shadow risk rule's week in one line, from its diary lines (A6-S07). It only reports; nothing is blocked.
import type { DecisionLine } from "./diary";
import type { RiskLabelName } from "./riskLabel";
import type { RiskLevel } from "./riskRule";
import { riskScoreOf, type RiskScore } from "./riskScore";

export type RiskWeek = RiskScore & { checks: number; low: number; check: number; high: number; flagged: number; text: string };

const LEVELS: readonly string[] = ["low", "check", "high"];
const LABELS: readonly string[] = ["bad", "good", "unknown"];

/** Only kind "risk". Level from chose.level (a line with an odd level is left out), label from outcome.label (none is waiting). */
export function riskWeekOf(lines: readonly DecisionLine[]): RiskWeek {
  const rows = lines
    .filter((l) => l.kind === "risk" && LEVELS.includes(l.chose.level as string))
    .map((l) => ({ level: l.chose.level as RiskLevel, label: (LABELS.includes(l.outcome?.label as string) ? l.outcome!.label : null) as RiskLabelName | null }));
  const n = (lv: RiskLevel) => rows.filter((r) => r.level === lv).length;
  const score = riskScoreOf(rows), low = n("low"), check = n("check"), high = n("high"), flagged = check + high;
  const text = `${rows.length} checks, ${flagged} flagged, ${score.bad} bad, ${score.caught} caught, ${score.goodStopped} good orders flagged${score.bad === 0 ? ", too few cases to judge" : ""}.`;
  return { ...score, checks: rows.length, low, check, high, flagged, text };
}
