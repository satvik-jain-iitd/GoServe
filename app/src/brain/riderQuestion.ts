// 4-S11: the question for a decision model, with no personal data. Riders become labels A to E; real ids stay in `labels`.
// The body follows the web decisions shape (state + questions.rider of type choice). No model field: the sender adds it.
import type { RiderRuleParams } from "./rider.params";
import type { RiderAdviserParams } from "./riderAdviser.params";
import type { RiderPicture } from "./riderPicture";
import { riderRuleOrder } from "./riderRule";

export type RiderLabel = "A" | "B" | "C" | "D" | "E";
export type RiderQuestion = {
  body: {
    state: { riders: { label: RiderLabel; metres: number | null; trips: number; pingAgeS: number | null }[] };
    questions: { rider: { type: "choice"; instructions: string; criteria: Record<string, string> } };
  };
  labels: Partial<Record<RiderLabel, string>>;
};

const RIDER_LABELS: readonly RiderLabel[] = ["A", "B", "C", "D", "E"];

/**
 * The rule's best maxOptions free riders, put back in list order, so label A is not always the rule's pick.
 * Null with 0 or 1 free rider: there is no choice to ask about. `_ruleParams` is kept for the card's signature; the order needs none.
 */
export function riderQuestion(p: RiderPicture, _ruleParams: RiderRuleParams, adviserParams: RiderAdviserParams): RiderQuestion | null {
  const best = new Set(riderRuleOrder(p).slice(0, Math.min(adviserParams.maxOptions, RIDER_LABELS.length)));
  if (best.size < 2) return null;
  const shown = p.riders.filter((x) => best.has(x));
  const labels: Partial<Record<RiderLabel, string>> = {};
  const criteria: Record<string, string> = {};
  const riders = shown.map((x, i) => {
    const label = RIDER_LABELS[i];
    labels[label] = x.id;
    criteria[label] = `Rider ${label}.`;
    return { label, metres: x.metres, trips: x.tripsToday, pingAgeS: x.pingAgeS };
  });
  criteria.none = "No rider.";
  return { body: { state: { riders }, questions: { rider: { type: "choice", instructions: adviserParams.instructions, criteria } } }, labels };
}
