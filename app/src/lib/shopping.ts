// Stage 9, sleeping part 10 (CR-0147): tomorrow's shopping, shop by shop. It wakes when the kitchen's shops, what it buys and a count of the store are there. It only suggests: nothing is ordered anywhere.
import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTOPILOT_PARAMS } from "../brain/autopilot.params";
import { buyList } from "../brain/buyList";
import { buyListUseOf } from "../brain/buyListUse";
import { ingredientSheetOf, type RecipeLine } from "../brain/ingredientSheet";
import type { Purchase } from "../brain/purchase";
import { stockBaseOf, stockItemKey, type StockCount } from "../brain/stockCount";
import { stockOnHand } from "../brain/stockOnHand";
import { istDayOf } from "../brain/time";
import { vendorPick } from "../brain/vendorPick";
import { dayAhead } from "./aiKitchen";

type Slots = Record<string, number>;
export type BuyRead = { now: string; day: string; orders: Slots; dishes: Record<string, Slots>; special: string[]; recipes: RecipeLine[]; items: { item: string; unit: string; pack: number; vendor: string | null }[]; counts: StockCount[]; buys: Purchase[]; sold: { dish: string; at: string; n: number }[] };
export async function readBuy(c: Pick<SupabaseClient, "rpc">, kitchen: string): Promise<BuyRead | null> { const { data, error } = await c.rpc("kitchen_buy_v1", { p_kitchen: kitchen }), a = data as BuyRead | null; return error || !a?.day || !Array.isArray(a.items) ? null : a; }

const amount = (base: number, unit: "g" | "ml" | "pc"): string => { const big = base >= 1000 && unit !== "pc", n = big ? base / 1000 : base; return `${Number(n.toFixed(2))} ${unit === "pc" ? "pc" : big ? (unit === "g" ? "kg" : "l") : unit}`; };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export type Shopping = { day: string; orders: number | null; shops: { shop: string; lines: { item: string; amount: string }[] }[]; count: string[] };   // count: counted too long ago, so nothing is guessed for it
export function shoppingOf(a: BuyRead, kitchen: string): Shopping | null {
  const P = AUTOPILOT_PARAMS, ahead = dayAhead({ day: a.day, orders: a.orders, dishes: a.dishes, special: a.special.map((day) => ({ day, kind: "festival" })), cards: [], pots: null, sold: {}, kept: {}, counts: [] }, kitchen);
  const known = new Set(a.recipes.map((r) => r.dishId)), plan = Object.entries(ahead?.plates ?? {}), whole = plan.length > 0 && plan.every(([id]) => known.has(id));   // one dish without a recipe and the plan is not whole: then the buys of the last days speak
  const use = whole ? buyListUseOf(ingredientSheetOf(plan.map(([dishId, portions]) => ({ dishId, dishName: dishId, portions })), a.recipes)) : {}, to = Date.parse(a.now);
  const seen = a.items.map((i) => {
    const key = stockItemKey(i.item), at = Math.max(0, ...a.counts.filter((c) => stockItemKey(c.item) === key).map((c) => Date.parse(c.countedAt))), pack = stockBaseOf(i.pack, i.unit)!;
    const sold = new Map<string, number>(); a.sold.filter((s) => Date.parse(s.at) > at).forEach((s) => sold.set(s.dish, (sold.get(s.dish) ?? 0) + s.n));
    const used = buyListUseOf(ingredientSheetOf([...sold].map(([dishId, portions]) => ({ dishId, dishName: dishId, portions })), a.recipes))[key] ?? 0;
    const past = Array.from({ length: P.historyDays }, (_, d) => { const day = istDayOf(new Date(to - (d + 1) * 86_400_000).toISOString()); return a.buys.filter((b) => stockItemKey(b.item) === key && istDayOf(b.boughtAt) === day).reduce((n, b) => n + (stockBaseOf(b.amount, b.unit)?.base ?? 0), 0); });
    return { item: key, baseUnit: pack.baseUnit, packBase: pack.base, onHand: stockOnHand({ now: a.now, item: i.item, counts: a.counts, buys: a.buys, usedSinceCount: used }, P), plannedPerDay: whole ? use[key] ?? 0 : null, pastDailyBuys: past.some((n) => n > 0) ? past : [] };
  });
  const { lines, needsCount } = buyList({ now: a.now, kitchenId: kitchen, day: a.day, items: seen }, P).chose, shops = new Map<string, { item: string; amount: string }[]>();
  const place = (item: string) => a.items.findIndex((i) => stockItemKey(i.item) === item);   // in the order the kitchen wrote its own list
  for (const l of [...lines].sort((x, y) => place(x.item) - place(y.item))) { const pick = vendorPick(a.buys, l.item, a.now, P), usual = a.items.find((i) => stockItemKey(i.item) === l.item)?.vendor, shop = usual ?? pick.vendor ?? "Any shop"; shops.set(shop, [...(shops.get(shop) ?? []), { item: cap(l.item), amount: amount(l.buyBase, l.baseUnit) }]); }
  return lines.length || needsCount.length ? { day: a.day, orders: ahead?.orders ?? null, shops: [...shops].map(([shop, x]) => ({ shop, lines: x })), count: needsCount.map(cap) } : null;
}
export const shoppingText = (s: Shopping, title: string): string => [title, ...s.shops.flatMap((x) => ["", x.shop, ...x.lines.map((l) => `${l.item}: ${l.amount}`)])].join("\n");
