// Tomorrow's shopping, shop by shop (CR-0147), and what the kitchen types in for it: what it buys, what is in the store, what was bought (CR-0191). It only suggests: nothing is ordered anywhere.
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
import { median } from "../brain/stats";
import { dayAhead } from "./aiKitchen";
import { formatRupees } from "./money";

type Slots = Record<string, number>;
export type Thing = { item: string; unit: string; pack: number; vendor: string | null };
export type BuyRead = { now: string; day: string; orders: Slots; dishes: Record<string, Slots>; special: string[]; recipes: RecipeLine[]; items: Thing[]; shops: string[]; counts: StockCount[]; buys: Purchase[]; sold: { dish: string; at: string; n: number }[] };
export async function readBuy(c: Pick<SupabaseClient, "rpc">, kitchen: string): Promise<BuyRead | null> { const { data, error } = await c.rpc("kitchen_buy_v1", { p_kitchen: kitchen }), a = data as BuyRead | null; return error || !a?.day || !Array.isArray(a.items) ? null : { ...a, shops: a.shops ?? [] }; }

type Base = "g" | "ml" | "pc";
/** What a thing is weighed and typed in: kilos, litres or pieces. */
export const bigUnit = (unit: string): "kg" | "l" | "pc" => { const b = stockBaseOf(1, unit)?.baseUnit; return b === "ml" ? "l" : b === "pc" ? "pc" : "kg"; };
const inBig = (base: number, unit: Base) => Number((unit === "pc" ? base : base / 1000).toFixed(3));
const amount = (base: number, unit: Base): string => { const big = base >= 1000 && unit !== "pc", n = big ? base / 1000 : base; return `${Number(n.toFixed(2))} ${unit === "pc" ? "pc" : big ? (unit === "g" ? "kg" : "l") : unit}`; };
export type Line = { item: string; amount: string | null; big: number | null; paid: string | null };   // amount null: nothing more to buy. big: the same in kilos, litres or pieces. paid: bought today, for this much
export type Shopping = { day: string; orders: number | null; shops: { shop: string; lines: Line[] }[]; count: string[]; open: { item: string; left: string }[] };   // count: counted too long ago, so nothing is guessed for it. open: neither a recipe nor enough buys say how much, so the kitchen decides
/** Null: the kitchen has not written down yet what it buys. */
export function shoppingOf(a: BuyRead, kitchen: string): Shopping | null {
  if (!a.items.length) return null;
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
  const { lines, needsCount } = buyList({ now: a.now, kitchenId: kitchen, day: a.day, items: seen }, P).chose, today = istDayOf(a.now), shops = new Map<string, Line[]>(), open: Shopping["open"] = [];
  for (const [n, i] of a.items.entries()) {   // in the order the kitchen wrote its own list
    const key = seen[n].item, l = lines.find((x) => x.item === key), here = seen[n].onHand, paid = a.buys.filter((b) => stockItemKey(b.item) === key && istDayOf(b.boughtAt) === today).reduce((s, b) => s + b.paidPaise, 0);
    if (needsCount.includes(key)) continue;
    if (!l && !paid) { if (seen[n].plannedPerDay === null && !median(seen[n].pastDailyBuys) && here.base !== null) open.push({ item: i.item, left: here.base > 0 ? `${amount(here.base, here.baseUnit)} in the store` : "Nothing in the store" }); continue; }
    const shop = i.vendor ?? vendorPick(a.buys, key, a.now, P).vendor ?? "Any shop";
    shops.set(shop, [...(shops.get(shop) ?? []), { item: i.item, amount: l ? amount(l.buyBase, l.baseUnit) : null, big: l ? inBig(l.buyBase, l.baseUnit) : null, paid: paid ? formatRupees(paid) : null }]);
  }
  return { day: a.day, orders: ahead?.orders ?? null, shops: [...shops].map(([shop, x]) => ({ shop, lines: x })), count: a.items.filter((i) => needsCount.includes(stockItemKey(i.item))).map((i) => i.item), open };
}
/** The line under Tomorrow's shopping on Today. */
export function shoppingLine(s: Shopping | null): string {
  if (!s) return "Write down what you buy, once";
  const n = s.shops.flatMap((x) => x.lines).filter((l) => l.amount).length;
  return n ? `${n} ${n === 1 ? "thing" : "things"} to buy` : s.count.length ? "Count the store first" : s.open.length ? "Say what you buy, it learns from it" : "Nothing more to buy";
}
export const shoppingText = (s: Shopping, title: string): string => [title, ...s.shops.map((x) => ({ ...x, lines: x.lines.filter((l) => l.amount) })).filter((x) => x.lines.length).flatMap((x) => ["", x.shop, ...x.lines.map((l) => `${l.item}: ${l.amount}`)])].join("\n");

// --- typed in by the kitchen ---
const NO: Record<string, string> = { name: "Write what it is.", pack: "How much is one pack?", shop: "Write the name of the shop.", amount: "How much did you buy?", paid: "What did you pay?", count: "One amount is not right.", gone: "It is not on the list any more.", too_many: "The list is full." };
async function tell(c: Pick<SupabaseClient, "rpc">, fn: string, args: object): Promise<string | null> {
  const { data, error } = await Promise.resolve(c.rpc(fn, args)).catch(() => ({ data: null, error: true })), a = data as { ok?: boolean; error?: string } | null;
  return !error && a?.ok ? null : NO[a?.error ?? ""] ?? "Could not save. Try again.";
}
/** What a person typed into a field for an amount: 2, 0.5 or 0,5. Not a number: null. */
export const typed = (v: string): number | null => { const t = v.trim().replace(",", "."); return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null; };
const whole = (n: number, unit: string) => unit !== "pc" || Number.isInteger(n);
export const saveThing = async (c: Pick<SupabaseClient, "rpc">, kitchen: string, t: { item: string; unit: string; pack: string; shop: string }): Promise<string | null> => {
  const pack = typed(t.pack);
  if (!t.item.trim()) return NO.name; if (!pack || !whole(pack, t.unit)) return NO.pack; if (!t.shop.trim()) return NO.shop;
  return tell(c, "kitchen_item_save_v1", { p_kitchen: kitchen, p_item: t.item, p_unit: t.unit, p_pack: pack, p_shop: t.shop });
};
export const removeThing = (c: Pick<SupabaseClient, "rpc">, kitchen: string, item: string) => tell(c, "kitchen_item_remove_v1", { p_kitchen: kitchen, p_item: item });
export const saveCount = async (c: Pick<SupabaseClient, "rpc">, kitchen: string, things: Thing[], now: Record<string, string>): Promise<string | null> => {
  const rows = things.map((t) => ({ item: t.item, amount: now[t.item]?.trim() ? typed(now[t.item]) : 0, unit: bigUnit(t.unit) })), bad = rows.find((r) => r.amount === null || !whole(r.amount, r.unit));
  return bad ? `Look at ${bad.item} again.` : tell(c, "kitchen_count_save_v1", { p_kitchen: kitchen, p_rows: rows });
};
export const saveBought = async (c: Pick<SupabaseClient, "rpc">, kitchen: string, t: Thing, b: { amount: string; paid: string; shop: string }): Promise<string | null> => {
  const n = typed(b.amount), paid = typed(b.paid), unit = bigUnit(t.unit);
  if (!n || !whole(n, unit)) return NO.amount; if (!paid) return NO.paid; if (!b.shop.trim()) return NO.shop;
  return tell(c, "kitchen_bought_v1", { p_kitchen: kitchen, p_item: t.item, p_amount: n, p_unit: unit, p_paid_paise: Math.round(paid * 100), p_shop: b.shop });
};
