// 10-S03: a stock count line and its check. A slip of the thumb never reaches the buy list.
// Units and the item key are the same as epic 5 (5-S07): kg, g, l, ml, pc; trimmed lower case.
import { isIsoTime, type IsoTime } from "./time";

export type StockUnit = "kg" | "g" | "l" | "ml" | "pc";
export type StockBaseUnit = "g" | "ml" | "pc";
export type StockCount = { kitchenId: string; item: string; amount: number; unit: string; countedAt: IsoTime };
export type StockChecked = { item: string; base: number; baseUnit: StockBaseUnit }; // item is the key

const STOCK_UNITS: Readonly<Record<StockUnit, { times: number; baseUnit: StockBaseUnit }>> = Object.freeze({
  kg: { times: 1000, baseUnit: "g" },
  g: { times: 1, baseUnit: "g" },
  l: { times: 1000, baseUnit: "ml" },
  ml: { times: 1, baseUnit: "ml" },
  pc: { times: 1, baseUnit: "pc" },
});

export const stockItemKey = (name: string): string => name.trim().toLowerCase();

/** Null for a unit outside the five. The base is rounded to 3 places to drop float dust. */
export function stockBaseOf(amount: number, unit: string): { base: number; baseUnit: StockBaseUnit } | null {
  const u = Object.hasOwn(STOCK_UNITS, unit) ? STOCK_UNITS[unit as StockUnit] : null;
  return u ? { base: Math.round(amount * u.times * 1000) / 1000, baseUnit: u.baseUnit } : null;
}

export function stockCountCheck(c: StockCount): StockChecked | { error: string } {
  const item = stockItemKey(c.item);
  if (!item) return { error: "item missing" };
  if (!isIsoTime(c.countedAt)) return { error: "countedAt must be an ISO time" };
  const b = stockBaseOf(c.amount, c.unit);
  if (!b) return { error: "unit must be kg, g, l, ml or pc" };
  if (!Number.isFinite(c.amount) || c.amount < 0) return { error: "amount must be 0 or more" };
  if (b.baseUnit === "pc" && !Number.isInteger(c.amount)) return { error: "pieces must be whole" };
  return { item, ...b };
}
