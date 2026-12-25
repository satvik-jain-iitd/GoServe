// A4-S03: the order forecast of every kitchen, added up per India hour of one day (one city pool of riders).
import { slotsOfDay, type IstDay, type SlotForecast, type SlotKey } from "./time";

/** 24 keys for the day; each is the sum of mid over every kitchen, or null when no "orders" row names it. */
export function rosterOrdersBySlot(forecasts: readonly SlotForecast[], day: IstDay): Record<SlotKey, number | null> {
  const out: Record<SlotKey, number | null> = Object.fromEntries(slotsOfDay(day).map((s) => [s.key, null]));
  for (const f of forecasts) if (f.of === "orders" && f.slot in out) out[f.slot] = (out[f.slot] ?? 0) + f.mid;
  return out;
}
