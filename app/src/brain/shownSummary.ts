// F1-S06: the first and the last time we showed for one order.
import type { ShownLine } from "./shownLine";
import type { IsoTime } from "./time";

export type ShownPoint = { low: number; at: IsoTime };
/** first and last skip lines with no number; count is every line of the order. */
export type ShownSummary = { first: ShownPoint | null; last: ShownPoint | null; count: number };

export function shownSummary(lines: readonly ShownLine[], orderId: string): ShownSummary | null {
  const mine = lines.filter((l) => l.orderId === orderId).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (mine.length === 0) return null;
  const nums = mine.filter((l): l is ShownLine & { low: number } => l.low !== null).map((l) => ({ low: l.low, at: l.at }));
  return { first: nums[0] ?? null, last: nums[nums.length - 1] ?? null, count: mine.length };
}
