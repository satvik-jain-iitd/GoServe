// A4-S12: the roster advice as diary lines, one per open hour. One pool of riders serves every kitchen, so a line has
// no order and no kitchen; diaryLineId (F2-S03) refuses that, so the id is made here with the subject "city".
// The same row always gives the same id, so a second run adds no second line.
import { diaryLine, isDiaryRefused, type DecisionLine } from "./diary";
import type { RosterRow } from "./rosterDay";

export function rosterDiaryLines(rows: readonly RosterRow[]): DecisionLine[] {
  const out: DecisionLine[] = [];
  for (const { seen, decision } of rows) {
    if (decision.chose.basis === "closed") continue;
    const line = diaryLine({ id: `roster:city:${seen.slot}`, kind: "roster", at: seen.now, seen, ruleVersion: decision.ruleVersion, chose: decision.chose });
    if (!isDiaryRefused(line)) out.push(line);
  }
  return out;
}
