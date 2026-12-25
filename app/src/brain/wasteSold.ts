// Epic 6 (6-S07): plates sold per dish in one kitchen day. The day of an order is the kitchen day of the time it was placed.
import { kitchenDayOf, type KitchenHours } from "./kitchenDay";
import type { IsoTime, IstDay } from "./time";

/** One order as the ledger sees it. No personal field. */
export type WasteOrder = {
  orderId: string; kitchenId: string; status: string; placedAt: IsoTime; deliveredAt: IsoTime | null;
  cookedAt: IsoTime | null; cancelledAt: IsoTime | null; cancelledBy: string | null; reasonCode: string | null;
  lines: { dishId: string; name: string; qty: number }[];
};

/** Dish id to plates sold. */
export function wasteSold(orders: readonly WasteOrder[], kitchenId: string, day: IstDay, hours: KitchenHours | null): Record<string, number> {
  // ponytail: only delivered counts as sold; an order still on the road at count time shows as not explained, and the check of 6-S11 points at it.
  const sold: Record<string, number> = {};
  for (const o of orders) {
    if (o.kitchenId !== kitchenId || o.status !== "delivered" || kitchenDayOf(o.placedAt, hours) !== day) continue;
    for (const l of o.lines) sold[l.dishId] = (sold[l.dishId] ?? 0) + l.qty;
  }
  return sold;
}
