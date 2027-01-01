// 10-S10: the short list of items to count: the biggest spend in the window first, then what the buy list needs counted.
// Start with the 10 items that cost the most (industry row 6).
import type { AutopilotParams } from "./autopilot.params";
import { purchaseCheck, type Purchase } from "./purchase";
import { stockItemKey } from "./stockCount";
import type { IsoTime } from "./time";

const COUNT_LIST_DAY_MS = 86_400_000;

/** Item keys, biggest spend first (a tie in name order), then the needsCount items not already there. */
export function countList(buys: readonly Purchase[], needsCount: readonly string[], now: IsoTime, params: AutopilotParams): string[] {
  const end = Date.parse(now);
  const start = end - params.countWindowDays * COUNT_LIST_DAY_MS;
  const spend = new Map<string, number>();
  for (const b of buys) {
    const c = purchaseCheck(b);
    if ("error" in c) continue;
    const at = Date.parse(c.boughtAt);
    if (at < start || at > end) continue;
    spend.set(c.item, (spend.get(c.item) ?? 0) + c.paidPaise);
  }
  const list = [...spend].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, params.countTopN).map(([item]) => item);
  for (const n of needsCount) {
    const key = stockItemKey(n);
    if (key && !list.includes(key)) list.push(key);
  }
  return list;
}
