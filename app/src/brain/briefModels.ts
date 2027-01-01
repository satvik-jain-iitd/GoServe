// F5-S08: one brief line per model seat: its score against the rule and its gate answer (F4-S12, F4-S15).
// The words are plain drafts; they wait for the owner's yes.
// ponytail: two kitchens with one kind give two lines with the same label; add the kitchen name when a second kitchen gets a seat.
import { BRIEF_KIND_WORDS, type BriefLine } from "./brief";
import type { DecisionKind } from "./diary";
import type { Scorecard } from "./scorecard";
import type { SeatGate } from "./seatGate";

export type BriefModelView = { kind: DecisionKind; kitchenId: string; card: Scorecard | null; gate: SeatGate | null };

export const BRIEF_NO_MODEL_LINE: BriefLine = Object.freeze({ text: "No model is watching yet. The rule makes every decision.", mark: "none" });

function briefModelLine(v: BriefModelView): BriefLine {
  const label = BRIEF_KIND_WORDS[v.kind];
  const c = v.card;
  if (!c) return { text: `${label}: a model watches. No score is set for it yet.`, mark: "none" };
  // A choice: who was right cannot be known in shadow, so no closer count and no gate reason.
  if (c.adviserCloser === "not_known" || c.ruleCloser === "not_known" || (c.judged === 0 && c.same + c.differ > 0)) {
    return { text: `${label}: same as the rule ${c.same} times, different ${c.differ} times. Who was right cannot be known in shadow.`, mark: "none" };
  }
  const head = `${label}: the model was closer on ${c.adviserCloser} of ${c.judged}, the rule on ${c.ruleCloser}.`;
  if (v.gate?.pass) return { text: `${head} Ready for your yes.`, mark: "watch" };
  const why = v.gate?.why.length ? ` Not ready: ${v.gate.why.join(" ")}` : "";
  return { text: head + why, mark: "none" };
}

export function briefModelLines(views: BriefModelView[] | null): BriefLine[] {
  return views?.length ? views.map(briefModelLine) : [BRIEF_NO_MODEL_LINE];
}
