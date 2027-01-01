// F4-S15: the gate. Has the model earned the owner's yes? Every number is in SEAT_GATE_PARAMS; the words are fixed.
// architecture.md 5.5 (the gate).
import type { AdviserSpeed } from "./adviserSpeed";
import type { SeatGateParams } from "./seat.params";
import type { Scorecard } from "./scorecard";

export type SeatGate = { pass: boolean; why: string[] };

const per100 = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Checks judged, days, closer share (ties left out), answered share, then speed. A choice in shadow stops at once. */
export function seatGateOf(card: Scorecard, speed: AdviserSpeed, limitMs: number, params: SeatGateParams): SeatGate {
  if (card.adviserCloser === "not_known" || card.ruleCloser === "not_known") return { pass: false, why: ["A choice cannot be judged in shadow."] };
  const why: string[] = [];
  if (card.judged < params.minJudged) why.push(`Only ${card.judged} judged decisions. It needs ${params.minJudged}.`);
  if (card.days < params.minDays) why.push(`Only ${card.days} days in shadow. It needs ${params.minDays}.`);
  const win = per100(card.adviserCloser, card.adviserCloser + card.ruleCloser);
  if (win < params.minWinPer100) why.push(`The model was closer on ${win} of 100. It needs ${params.minWinPer100}.`);
  const answered = per100(card.answered, card.decisions);
  if (answered < params.minAnsweredPer100) why.push(`It answered ${answered} of 100. It needs ${params.minAnsweredPer100}.`);
  if (speed.p95 === null) why.push("No answer times yet.");
  else if (speed.p95 > limitMs) why.push(`Slow: ${speed.p95} ms. The limit is ${limitMs} ms.`);
  return { pass: why.length === 0, why };
}
