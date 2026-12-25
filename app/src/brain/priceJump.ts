// 10-S08: a flag when the latest price of an item is far above the median of the buys before it.
import type { AutopilotParams } from "./autopilot.params";
import { purchaseCheck, type Purchase } from "./purchase";
import { median } from "./stats";
import { stockItemKey } from "./stockCount";

export type PriceJump =
  | { flagged: boolean; jumpPercent: number; medianPerBase: number; latestPerBase: number }
  | { flagged: false; reason: "too few buys" };

export function priceJump(buys: readonly Purchase[], item: string, params: AutopilotParams): PriceJump {
  const key = stockItemKey(item);
  const good = buys
    .map(purchaseCheck)
    .flatMap((c) => ("error" in c || c.item !== key ? [] : [{ at: Date.parse(c.boughtAt), price: c.pricePerBase }]))
    .sort((a, b) => a.at - b.at);
  const latest = good.pop();
  const earlier = good.slice(-params.priceBuysBack).map((b) => b.price);
  const m = median(earlier);
  if (!latest || earlier.length < params.priceMinBuys || !m) return { flagged: false, reason: "too few buys" };
  const share = latest.price / m - 1;
  return { flagged: share > params.priceJumpShare, jumpPercent: Math.round(share * 100), medianPerBase: m, latestPerBase: latest.price };
}
