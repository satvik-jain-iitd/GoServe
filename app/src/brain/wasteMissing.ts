// Epic 6 (6-S15): days with delivered orders and no count line at all. A part count is not missing (the ledger shows it).
import { kitchenDayOf, type KitchenHours } from "./kitchenDay";
import type { IstDay } from "./time";
import type { WasteLine } from "./wasteLine";
import type { WasteOrder } from "./wasteSold";

export function wasteMissingDays(
  orders: readonly WasteOrder[], lines: readonly WasteLine[], kitchenId: string, from: IstDay, to: IstDay, hours: KitchenHours | null,
): IstDay[] {
  const counted = new Set(lines.filter((l) => l.kitchenId === kitchenId).map((l) => l.day));
  const missing = new Set<IstDay>();
  for (const o of orders) {
    if (o.kitchenId !== kitchenId || o.status !== "delivered") continue;
    const day = kitchenDayOf(o.placedAt, hours);
    if (day >= from && day <= to && !counted.has(day)) missing.add(day);
  }
  return [...missing].sort();
}
