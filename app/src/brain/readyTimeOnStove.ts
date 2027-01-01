// Epic 2 (2-S02): how many orders of one kitchen were on the stove at one moment.
import type { ReadyTimeOrder } from "./readyTime.params";

const after = (x: string | null, t: number) => x === null || Date.parse(x) > t;

/** Orders accepted before `at` (not at it), not yet Ready and not cancelled by then. */
export function readyTimeOnStove(orders: ReadyTimeOrder[], at: string): number {
  const t = Date.parse(at);
  return orders.filter((o) => Date.parse(o.acceptedAt) < t && after(o.readyAt, t) && after(o.cancelledAt, t)).length;
}
