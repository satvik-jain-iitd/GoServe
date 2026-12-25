// A1-S05: the windows when a dish could not be bought: it was sold out, or its kitchen was closed.
// The span work is changeSpans (F1-S04); this file only joins the two kinds and cuts them to the asked window.
import type { ChangeLine } from "./changeLine";
import { changeSpans, type ChangeSpan } from "./changeSpans";
import type { IsoTime } from "./time";

export type LostDemandWindow = { from: IsoTime; to: IsoTime; why: "sold_out" | "kitchen_closed" };
export type LostDemandWindowAsk = { kitchenId: string; dishId: string; from: IsoTime; until: IsoTime };

/** Sorted by start; not merged (lostDemandOpenMinutes merges). */
export function lostDemandWindows(changes: readonly ChangeLine[], q: LostDemandWindowAsk): LostDemandWindow[] {
  const off = (spans: ChangeSpan[], why: LostDemandWindow["why"]) =>
    spans.filter((s) => Date.parse(s.to) > Date.parse(q.from))
      .map((s): LostDemandWindow => ({ from: Date.parse(s.from) < Date.parse(q.from) ? q.from : s.from, to: s.to, why }));
  return [
    ...off(changeSpans(changes, { thing: "dish", id: q.dishId, field: "available", on: false, until: q.until }), "sold_out"),
    ...off(changeSpans(changes, { thing: "kitchen", id: q.kitchenId, field: "open", on: false, until: q.until }), "kitchen_closed"),
  ].sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
}
