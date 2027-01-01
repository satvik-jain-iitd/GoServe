// 3-S08: replay the fixed and the p80 promise over past orders. No peeking is inside promiseP80Seen.
// Sorted by placedAt, then orderId, so the same orders in any order give the same rows.
import { promiseFixed } from "./promiseFixed";
import { promiseP80 } from "./promiseP80";
import { promiseP80Seen } from "./promiseP80Seen";
import type { PromiseOrder, PromiseParams } from "./promise.params";
import { isIsoTime, minutesBetween, type IsoTime } from "./time";

export type PromiseReplayRow = { orderId: string; kitchenId: string; placedAt: IsoTime; fixedMin: number; p80Min: number; p80Version: string; tookMin: number | null; status: string };

export function promiseReplay(orders: readonly PromiseOrder[], params: PromiseParams): PromiseReplayRow[] {
  const sorted = orders.filter((o) => isIsoTime(o.placedAt))
    .sort((a, b) => Date.parse(a.placedAt) - Date.parse(b.placedAt) || (a.orderId < b.orderId ? -1 : a.orderId > b.orderId ? 1 : 0));
  const rows: PromiseReplayRow[] = [];
  for (const o of sorted) {
    const fixed = promiseFixed({ now: o.placedAt }, params);
    const seen = promiseP80Seen(orders, { now: o.placedAt, kitchenId: o.kitchenId }, params);
    if (!fixed || !seen) continue;
    const p80 = promiseP80(seen, params);
    const tookMin = o.status === "delivered" && o.deliveredAt && isIsoTime(o.deliveredAt) ? minutesBetween(o.placedAt, o.deliveredAt) : null;
    rows.push({ orderId: o.orderId, kitchenId: o.kitchenId, placedAt: o.placedAt, fixedMin: fixed.chose.promisedMin, p80Min: p80.chose.promisedMin, p80Version: p80.ruleVersion, tookMin, status: o.status });
  }
  return rows;
}
