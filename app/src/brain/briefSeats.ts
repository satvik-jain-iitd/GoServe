// F5-S16: every seat that is not off becomes a scorecard and a gate answer, for the models part of the brief.
import type { BriefParams } from "./brief.params";
import type { BriefModelView } from "./briefModels";
import { adviserSpeedOf } from "./adviserSpeed";
import { DECISION_KINDS, type DecisionKind, type DecisionLine } from "./diary";
import { scorecardOf } from "./scorecard";
import { scoreChoiceLine } from "./scoreChoice";
import { scoreGuessLine, type LineScore } from "./scoreGuess";
import { scoreLabelLine } from "./scoreLabel";
import { seatOf, type SeatRow } from "./seat";
import { SEAT_GATE_PARAMS, SHADOW_PARAMS } from "./seat.params";
import { seatGateOf, type SeatGate } from "./seatGate";
import type { Scorecard } from "./scorecard";
import { addDays, type IstDay } from "./time";

const BRIEF_SCORERS: Readonly<Record<"guess" | "choice" | "label", (line: DecisionLine, field: string) => LineScore>> =
  Object.freeze({ guess: scoreGuessLine, choice: scoreChoiceLine, label: scoreLabelLine });

/** One seat's scorecard over the last p.modelDays and its gate (F4-S15). Null: the kind has no scorer. Also the admin's seat sheet (W17B). */
export function seatCardOf(lines: DecisionLine[], kind: DecisionKind, kitchenId: string, day: IstDay, p: BriefParams): { card: Scorecard; gate: SeatGate } | null {
  const scorer = p.scoreFields[kind];
  if (!scorer) return null;
  const [how, field] = scorer;
  const card = scorecardOf(lines, { kind, kitchenId, from: addDays(day, 1 - p.modelDays), to: day }, (l) => BRIEF_SCORERS[how](l, field));
  const speed = adviserSpeedOf(lines.filter((l) => l.kind === kind && l.kitchenId === kitchenId), SHADOW_PARAMS.maxMs);
  return { card, gate: seatGateOf(card, speed, SHADOW_PARAMS.maxMs, SEAT_GATE_PARAMS) };
}

export function briefModelViews(seatRows: SeatRow[] | null, kitchenIds: string[], lines: DecisionLine[], day: IstDay, p: BriefParams): BriefModelView[] {
  const views: BriefModelView[] = [];
  for (const kitchenId of kitchenIds) {
    for (const kind of DECISION_KINDS) {
      if (seatOf(seatRows, kind, kitchenId).mode === "off") continue;
      views.push({ kind, kitchenId, ...(seatCardOf(lines, kind, kitchenId, day, p) ?? { card: null, gate: null }) });
    }
  }
  return views;
}
