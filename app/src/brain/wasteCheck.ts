// Epic 6 (6-S11): the check on a row that does not add up. A gap is flagged only when it is above gapPlates AND above gapShare of what was there.
import type { WasteParams } from "./waste.params";
import type { WasteRow } from "./wasteRow";

export type WasteCheck = { state: "ok" | "check" | "not counted"; words: string | null };

export function wasteCheck(row: WasteRow, params: WasteParams): WasteCheck {
  if (row.note === "not counted" || row.there === null || row.notExplained === null) return { state: "not counted", words: null };
  const n = row.notExplained, gap = Math.abs(n);
  if (!(gap > params.gapPlates && gap > params.gapShare * row.there)) return { state: "ok", words: null };
  return { state: "check", words: n > 0 ? `${gap} plate${gap === 1 ? "" : "s"} not explained` : `sold ${gap} more than was cooked` };
}
