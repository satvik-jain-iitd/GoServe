// 1-S03: portions of each dish per open hour of one kitchen. A menu dish with no sale is 0.
// A line with a quantity that is not a whole number above 0 is skipped and listed.
import { slotKeyOf, type IsoTime, type SlotCount, type SlotKey } from "./time";

export type ForecastDishLine = { kitchenId: string; placedAt: IsoTime; dishId: string; qty: number };
export type ForecastDishCounts = { counts: SlotCount[]; badLines: ForecastDishLine[] };

export function forecastDishCounts(lines: readonly ForecastDishLine[], kitchenId: string, openSlots: readonly SlotKey[], menuDishIds: readonly string[]): ForecastDishCounts {
  const open = new Set(openSlots);
  const n = new Map<string, number>();
  for (const s of openSlots) for (const d of menuDishIds) n.set(`${s}|${d}`, 0);
  const badLines: ForecastDishLine[] = [];
  for (const l of lines) {
    if (l.kitchenId !== kitchenId) continue;
    if (!Number.isInteger(l.qty) || l.qty <= 0) { badLines.push(l); continue; }
    const s = slotKeyOf(l.placedAt);
    if (open.has(s)) n.set(`${s}|${l.dishId}`, (n.get(`${s}|${l.dishId}`) ?? 0) + l.qty);
  }
  const counts = [...n].map(([k, count]): SlotCount => {
    const [slot, dish] = k.split("|");
    return { kitchenId, slot, of: `dish:${dish}`, count };
  });
  counts.sort((a, b) => (a.slot === b.slot ? (a.of < b.of ? -1 : a.of > b.of ? 1 : 0) : a.slot < b.slot ? -1 : 1));
  return { counts, badLines };
}
