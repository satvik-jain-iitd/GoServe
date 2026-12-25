// 10-S05: stock on hand = the last count, plus the buys since it, minus the planned use since it.
// The caller gives usedSinceCount in base units (from the ingredient sheet, 10-S20). This file reads no plan.
import type { AutopilotParams } from "./autopilot.params";
import { purchaseCheck, type Purchase } from "./purchase";
import { stockCountCheck, stockItemKey, type StockBaseUnit, type StockCount } from "./stockCount";
import type { IsoTime } from "./time";

export type StockOnHand =
  | { base: number; baseUnit: StockBaseUnit; ranShort: boolean; countedAt: IsoTime }
  | { base: null; reason: "never counted" | "count too old" };

const STOCK_ON_HAND_DAY_MS = 86_400_000;

export function stockOnHand(
  q: { now: IsoTime; item: string; counts: readonly StockCount[]; buys: readonly Purchase[]; usedSinceCount: number },
  params: AutopilotParams,
): StockOnHand {
  const item = stockItemKey(q.item);
  const now = Date.parse(q.now);
  let last: { at: number; countedAt: IsoTime; base: number; baseUnit: StockBaseUnit } | null = null;
  for (const c of q.counts) {
    const ok = stockCountCheck(c);
    if ("error" in ok || ok.item !== item) continue;
    const at = Date.parse(c.countedAt);
    if (at <= now && (!last || at > last.at)) last = { at, countedAt: c.countedAt, base: ok.base, baseUnit: ok.baseUnit };
  }
  if (!last) return { base: null, reason: "never counted" };
  if ((now - last.at) / STOCK_ON_HAND_DAY_MS > params.countMaxAgeDays) return { base: null, reason: "count too old" };
  let bought = 0;
  for (const b of q.buys) {
    const ok = purchaseCheck(b);
    if ("error" in ok || ok.item !== item || ok.baseUnit !== last.baseUnit) continue;
    const at = Date.parse(ok.boughtAt);
    if (at > last.at && at <= now) bought += ok.base;
  }
  const left = Math.round((last.base + bought - q.usedSinceCount) * 1000) / 1000;
  return { base: Math.max(0, left), baseUnit: last.baseUnit, ranShort: left < 0, countedAt: last.countedAt };
}
