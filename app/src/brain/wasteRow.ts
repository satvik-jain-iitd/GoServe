// Epic 6 (6-S10): the ledger row of one dish. carried in + cooked = sold + lost after cooking + left + not explained.
import type { WasteParams } from "./waste.params";
import type { WasteFate, WasteLine } from "./wasteLine";

export type WasteRow = {
  dishId: string; dishName: string; carriedIn: number; cooked: number | null; sold: number; lost: number;
  left: number | null; went: WasteFate | null; there: number | null; countedLeft: number | null;
  notExplained: number | null; share: number | null; note: "not counted" | "nothing cooked" | null;
};

/** No rounding here: a screen rounds. A dish with no count line is "not counted"; nothing there is "nothing cooked", never 0 percent. */
export function wasteRow(
  dish: { dishId: string; dishName: string }, line: WasteLine | null, carriedIn: number, sold: number, lost: number, params: WasteParams,
): WasteRow {
  const base = { dishId: dish.dishId, dishName: dish.dishName, carriedIn, sold, lost };
  if (!line) return { ...base, cooked: null, left: null, went: null, there: null, countedLeft: null, notExplained: null, share: null, note: "not counted" };
  const there = carriedIn + line.cooked;
  const countedLeft = line.went !== null && params.lostFates.includes(line.went) ? line.left : 0;
  return {
    ...base, cooked: line.cooked, left: line.left, went: line.went, there, countedLeft,
    notExplained: there - sold - lost - line.left,
    share: there > 0 ? countedLeft / there : null,
    note: there > 0 ? null : "nothing cooked",
  };
}
