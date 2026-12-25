// 1-S02: real orders per open hour of one kitchen. A quiet open hour is 0; a closed hour has no count.
// Status is not read: a cancelled order still means a customer wanted food. Synthetic rows are left out.
import { slotKeyOf, type IsoTime, type SlotCount, type SlotKey } from "./time";

export type ForecastOrderIn = { orderId: string; kitchenId: string; placedAt: IsoTime; synthetic: boolean };
export type ForecastOrderCounts = { counts: SlotCount[]; outsideOpen: string[] };

export function forecastOrderCounts(rows: readonly ForecastOrderIn[], kitchenId: string, openSlots: readonly SlotKey[]): ForecastOrderCounts {
  const n = new Map<SlotKey, number>(openSlots.map((s) => [s, 0]));
  const outsideOpen: string[] = [];
  for (const r of rows) {
    if (r.kitchenId !== kitchenId || r.synthetic) continue;
    const k = slotKeyOf(r.placedAt);
    if (n.has(k)) n.set(k, n.get(k)! + 1);
    else outsideOpen.push(r.orderId);
  }
  return { counts: [...n].map(([slot, count]) => ({ kitchenId, slot, of: "orders", count })), outsideOpen };
}
