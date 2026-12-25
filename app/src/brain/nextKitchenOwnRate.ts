// 9-S09: our own ask-to-order rate after a kitchen opens, and the next params version that uses it.
// The function only proposes; the owner's yes is the commit that ships it (architecture.md 2.5).
import type { NextKitchenParams } from "./nextKitchen.params";
import type { IsoTime } from "./time";

// who is the short server code (9-S21), never a login id.
export type NextKitchenOwnRateSeen = { openAt: IsoTime; asks: readonly { who: string; at: IsoTime }[]; orders: readonly { who: string; at: IsoTime }[] };

const DAY_MS = 86_400_000;

export function nextKitchenOwnRate(x: NextKitchenOwnRateSeen, p: NextKitchenParams): { rate: number; asked: number; ordered: number } | { rate: null; reason: string } {
  const open = Date.parse(x.openAt);
  const end = open + p.firstDays * DAY_MS;
  const askers = new Set(x.asks.filter((a) => Date.parse(a.at) < open).map((a) => a.who));
  if (askers.size < p.minAsksForRate) return { rate: null, reason: `fewer than ${p.minAsksForRate} asks` };
  const buyers = new Set(x.orders.filter((o) => askers.has(o.who) && Date.parse(o.at) >= open && Date.parse(o.at) < end).map((o) => o.who));
  return { rate: Math.round((buyers.size / askers.size) * 100) / 100, asked: askers.size, ordered: buyers.size };
}

/** A new frozen object, version number plus one, with mid set to our own rate. */
export function nextKitchenParamsWithRate(p: NextKitchenParams, rate: number): NextKitchenParams {
  return Object.freeze({
    ...p,
    version: p.version.replace(/@(\d+)$/, (_, n: string) => `@${Number(n) + 1}`),
    rateMid: rate,
    rateLow: Math.min(p.rateLow, rate),
    rateHigh: Math.max(p.rateHigh, rate),
  });
}
