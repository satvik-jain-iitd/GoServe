// 10-S07: the cheapest recent vendor for one item. Only a suggestion: nothing is ordered.
import type { AutopilotParams } from "./autopilot.params";
import { purchaseCheck, type Purchase } from "./purchase";
import { stockItemKey } from "./stockCount";
import type { IsoTime } from "./time";

export type VendorPick = { vendor: string; pricePerBase: number; boughtAt: IsoTime } | { vendor: null; reason: "no recent vendor" };

const VENDOR_PICK_DAY_MS = 86_400_000;

/** Each vendor's latest buy inside the window; the lowest price per g, ml or pc wins; a tie goes to the latest buy. */
export function vendorPick(buys: readonly Purchase[], item: string, now: IsoTime, params: AutopilotParams): VendorPick {
  const key = stockItemKey(item);
  const end = Date.parse(now);
  const start = end - params.vendorWindowDays * VENDOR_PICK_DAY_MS;
  const lastOf = new Map<string, { at: number; pricePerBase: number; boughtAt: IsoTime }>();
  for (const b of buys) {
    const c = purchaseCheck(b);
    if ("error" in c || c.item !== key) continue;
    const at = Date.parse(c.boughtAt);
    if (at < start || at > end) continue;
    const had = lastOf.get(c.vendor);
    if (!had || at > had.at) lastOf.set(c.vendor, { at, pricePerBase: c.pricePerBase, boughtAt: c.boughtAt });
  }
  let best: [string, { at: number; pricePerBase: number; boughtAt: IsoTime }] | null = null;
  for (const e of lastOf) {
    if (!best || e[1].pricePerBase < best[1].pricePerBase || (e[1].pricePerBase === best[1].pricePerBase && e[1].at > best[1].at)) best = e;
  }
  return best ? { vendor: best[0], pricePerBase: best[1].pricePerBase, boughtAt: best[1].boughtAt } : { vendor: null, reason: "no recent vendor" };
}
