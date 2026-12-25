// 10-S04: a purchase line and its price per g, ml or piece, so two vendors compare fairly.
// Units, item names and whole pieces have one home: stockCountCheck (10-S03).
import { stockCountCheck, type StockChecked } from "./stockCount";
import type { IsoTime } from "./time";

export type Purchase = { kitchenId: string; vendor: string; item: string; amount: number; unit: string; paidPaise: number; boughtAt: IsoTime };
// pricePerBase = paise per g, ml or pc; not rounded, since 3.05 paise per g is a real price.
export type PurchaseChecked = StockChecked & { vendor: string; paidPaise: number; pricePerBase: number; boughtAt: IsoTime };

export function purchaseCheck(p: Purchase): PurchaseChecked | { error: string } {
  const s = stockCountCheck({ kitchenId: p.kitchenId, item: p.item, amount: p.amount, unit: p.unit, countedAt: p.boughtAt });
  if ("error" in s) return s;
  if (!(p.amount > 0)) return { error: "amount must be more than 0" };
  const vendor = p.vendor.trim();
  if (!vendor) return { error: "vendor missing" };
  if (!(Number.isFinite(p.paidPaise) && p.paidPaise > 0)) return { error: "price must be more than 0" };
  return { ...s, vendor, paidPaise: p.paidPaise, pricePerBase: p.paidPaise / s.base, boughtAt: p.boughtAt };
}
