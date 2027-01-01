// 3-S15: the past door-to-door minutes the learned promise sees, with no peeking:
// only orders of this kitchen, of this India hour, inside the lookback, delivered before now. Ids and minutes only.
import type { PromiseOrder, PromiseParams } from "./promise.params";
import { isIsoTime, istHourOf, minutesBetween, type IsoTime } from "./time";

/** This is `seen` on the diary line. */
export type PromiseP80Seen = { now: IsoTime; kitchenId: string; hourIst: number; pastMin: number[] };

export function promiseP80Seen(orders: readonly PromiseOrder[], q: { now: IsoTime; kitchenId: string }, params: PromiseParams): PromiseP80Seen | null {
  if (!isIsoTime(q.now)) return null;
  const now = Date.parse(q.now);
  const from = now - params.lookbackDays * 86_400_000;
  const hourIst = istHourOf(q.now);
  const pastMin = orders
    .filter((o) => o.kitchenId === q.kitchenId && o.status === "delivered" && o.deliveredAt != null
      && Date.parse(o.deliveredAt) < now && Date.parse(o.placedAt) >= from && istHourOf(o.placedAt) === hourIst)
    .map((o) => minutesBetween(o.placedAt, o.deliveredAt as IsoTime))
    .sort((a, b) => a - b);
  return { now: q.now, kitchenId: q.kitchenId, hourIst, pastMin };
}
