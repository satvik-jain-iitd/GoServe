// Epic 6 (6-S08): plates lost after cooking. A cancel after the cooking stamp (the first order.preparing or order.ready) loses its plates.
// The reason is the A2 code when it exists, else "unknown": never guessed.
import { kitchenDayOf, type KitchenHours } from "./kitchenDay";
import type { IstDay } from "./time";
import type { WasteOrder } from "./wasteSold";

/** by: cancelled_by or "unknown"; reason: the A2 code or "unknown". */
export type WasteLost = { dishId: string; plates: number; by: string; reason: string };

export function wasteLost(orders: readonly WasteOrder[], kitchenId: string, day: IstDay, hours: KitchenHours | null): WasteLost[] {
  const rows = new Map<string, WasteLost>();
  for (const o of orders) {
    if (o.kitchenId !== kitchenId || o.status !== "cancelled" || o.cookedAt === null || kitchenDayOf(o.placedAt, hours) !== day) continue;
    if (Date.parse(o.cookedAt) > Date.parse(o.cancelledAt ?? o.cookedAt)) continue;
    const by = o.cancelledBy ?? "unknown", reason = o.reasonCode ?? "unknown";
    for (const l of o.lines) {
      const key = `${l.dishId}|${by}|${reason}`;
      const row = rows.get(key) ?? { dishId: l.dishId, plates: 0, by, reason };
      row.plates += l.qty;
      rows.set(key, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.plates - a.plates || (a.dishId < b.dishId ? -1 : a.dishId > b.dishId ? 1 : 0));
}
