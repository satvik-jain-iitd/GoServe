// Epic 2 (2-S12): replay past orders oldest first. Each order is guessed from what was known at its Accept only:
// the no-peek rule lives in readyTimeMedian and readyTimeOnStove.
import { READY_FIXED_PARAMS, type ReadyTimeOrder, type ReadyTimeParams } from "./readyTime.params";
import { readyTimeMedianGuess } from "./readyTimeAdviser";
import { readyTimeFixed, type ReadyTimeChose } from "./readyTimeFixed";
import { readyTimeResult, type ReadyTimeResult } from "./readyTimeResult";
import { readyTimeSeen, type ReadyTimeSeen } from "./readyTimeSeen";

export type ReadyTimeReplayRow = { orderId: string; seen: ReadyTimeSeen; rule: ReadyTimeChose; median: ReadyTimeChose | null; ruleResult: ReadyTimeResult; medianResult: ReadyTimeResult | null };

export function readyTimeReplay(orders: ReadyTimeOrder[], kitchenId: string, fixedPrepMin: number, params: ReadyTimeParams): ReadyTimeReplayRow[] {
  const sorted = [...orders].sort((a, b) => Date.parse(a.acceptedAt) - Date.parse(b.acceptedAt) || (a.orderId < b.orderId ? -1 : a.orderId > b.orderId ? 1 : 0));
  const rows: ReadyTimeReplayRow[] = [];
  for (const o of sorted) {
    const seen = readyTimeSeen({ now: o.acceptedAt, kitchenId, orderId: o.orderId, itemCount: o.itemCount, lineCount: o.lineCount, fixedPrepMin, history: sorted }, params);
    if (seen === null) return [];   // bad fixed minutes: no guess for any order
    const rule = readyTimeFixed(seen, READY_FIXED_PARAMS).chose;
    const median = readyTimeMedianGuess(seen);
    rows.push({
      orderId: o.orderId, seen, rule, median,
      ruleResult: readyTimeResult(rule.readyMin, o.acceptedAt, o.readyAt, params),
      medianResult: median && readyTimeResult(median.readyMin, o.acceptedAt, o.readyAt, params),
    });
  }
  return rows;
}
