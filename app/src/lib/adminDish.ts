// Stage 9 (CR-0144): what a dish sells, what is left on it, who liked it, and one piece of advice. The rules are the copied logic (src/brain/menu*); here stand the read, the words and the save.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChangeLine } from "../brain/changeLine";
import { changeSpans } from "../brain/changeSpans";
import { dishCostOn, type DishCost } from "../brain/dishCost";
import { MENU_PARAMS } from "../brain/menu.params";
import { menuCheck, type MenuCheckRow } from "../brain/menuCheck";
import { menuDaySlotsOf } from "../brain/menuDaySlots";
import { menuPriceCheck, type MenuPriceVerdict } from "../brain/menuPriceCheck";
import { menuPriceSidesOf } from "../brain/menuPriceSides";
import type { MenuRatingRow } from "../brain/menuRatingsSpread";
import { istDayOf } from "../brain/time";
import { formatRupees } from "./money";
import { reasonOf } from "./orderEnd";

type Rpc = Pick<SupabaseClient, "rpc">;
export type CookNow = { dishId: string; mode: "batch" | "to_order"; portionsPerBatch: number | null; smallestBatch: number | null; cookMin: number | null; holdMin: number | null };
export type MenuAi = {
  now: string; hours: { opens: string | null; closes: string | null } | null; lines: { dish: string; price: number; at: string; n: number }[]; costs: DishCost[]; ratings: MenuRatingRow[];
  likes: Record<string, { yes: number; of: number }>; said: { dish: string; reason: string; n: number }[]; prices: { dish: string; at: string; old: number; new: number }[]; off: { dish: string; at: string; on: boolean }[]; cards: CookNow[];
};
/** Null when the server has no AI part, or did not answer: then the menu stands as before. */
export async function readMenuAi(c: Rpc, kitchen: string): Promise<MenuAi | null> { const { data, error } = await c.rpc("admin_menu_ai_v1", { p_kitchen: kitchen }); const a = data as MenuAi | null; return error || !a?.now || !Array.isArray(a.lines) ? null : a; }

const DAY = 86_400_000, WEEKS4 = 28 * DAY, iso = (n: number) => new Date(n).toISOString();
export type Dish = { id: string; price_paise: number };
export type DishFacts = { row: MenuCheckRow; cost: number | null; aDay: number | null; liked: { yes: number; of: number } | null; said: { word: string; n: number } | null; since: { price: number; verdict: MenuPriceVerdict } | null; card: CookNow | null };
/** Enough said to stand on the menu: the admin's own floor of three, as everywhere. */
const FLOOR = 3;
export function dishFacts(a: MenuAi, kitchen: string, dishes: Dish[]): Record<string, DishFacts> {
  const now = Date.parse(a.now), sale = a.lines.map((l) => ({ kitchenId: kitchen, placedAt: l.at, dishId: l.dish, plates: l.n, pricePaise: l.price }));
  const rows = menuCheck({ now: a.now, kitchenId: kitchen, menu: dishes.map((d) => ({ dishId: d.id, pricePaise: d.price_paise })), lines: sale, costs: a.costs, ratings: a.ratings }, MENU_PARAMS).chose.rows;
  const firstSale = new Map<string, number>(); a.lines.forEach((l) => firstSale.set(l.dish, Math.min(firstSale.get(l.dish) ?? Infinity, Date.parse(l.at))));
  return Object.fromEntries(dishes.map((d, i): [string, DishFacts] => {
    const row = rows[i], from = Math.max(now - WEEKS4, firstSale.get(d.id) ?? now), days = Math.min(28, Math.max(1, Math.ceil((now - from) / DAY))), likes = a.likes[d.id], said = a.said.find((s) => s.dish === d.id);
    const change = a.prices.filter((p) => p.dish === d.id && p.new === d.price_paise).at(-1);
    let since: DishFacts["since"] = null;
    if (change && now - Date.parse(change.at) <= WEEKS4 * 2) {
      const at = Date.parse(change.at), q = { dishId: d.id, changeAt: change.at, from: iso(at - WEEKS4), to: iso(Math.min(now, at + WEEKS4)) }, slots = menuDaySlotsOf({ from: q.from, to: q.to, opensAt: a.hours?.opens ?? null, closesAt: a.hours?.closes ?? null });
      const off = changeSpans(a.off.filter((o) => o.dish === d.id).map((o): ChangeLine => ({ thing: "dish", id: d.id, field: "available", old: !o.on, new: o.on, at: o.at, role: "admin" })), { thing: "dish", id: d.id, field: "available", on: false, until: q.to });
      if (slots) since = { price: change.new, verdict: menuPriceCheck(menuPriceSidesOf(q, sale, slots, off), MENU_PARAMS).verdict };
    }
    return [d.id, { row, cost: dishCostOn(a.costs, d.id, istDayOf(a.now)), aDay: row.plates >= MENU_PARAMS.minPlates ? Math.round(row.plates / days) : null, liked: likes && likes.of >= FLOOR ? likes : null,
      said: said && said.n >= FLOOR ? { word: reasonOf(said.reason)[1], n: said.n } : null, since, card: a.cards.find((c) => c.dishId === d.id) ?? null }];
  }));
}
export const stars = (n: number): string => `${n.toFixed(1)} stars`;
/** The one line under a dish that needs a look; null when it does fine. */
export function needLine(f: DishFacts): string | null {
  const r = f.row, food = r.score === null ? "" : ` · ${stars(r.score)}`;
  if (f.said) return `${f.said.n} said ${f.said.word}`;
  switch (r.say) {
    case "try_price": return f.since?.verdict === "too_soon" ? null : `Try ${formatRupees(r.tryPricePaise!)}`;   // a price that just changed is left alone until it can be judged
    case "fix_the_food": return `Fix the food first${food}`;
    case "think_of_dropping": case "show_it_more": return `Few order it${food}`;
    default: return null;
  }
}
export type Advice = { title: string; line: string; act?: "use" | "call"; quiet?: boolean };
const MOVED: Record<Exclude<MenuPriceVerdict, "too_soon">, string> = { rose: "more orders", fell: "fewer orders", about_same: "about the same orders" };
export function adviceOf(f: DishFacts): Advice | null {
  const r = f.row, food = r.score === null ? "" : `${stars(r.score)} for the food. `;
  if (f.said) return { title: "Fix the food first", line: `${f.said.n} said ${f.said.word} in 7 days.`, act: "call" };
  if (f.since && f.since.verdict !== "too_soon") return { title: `Since ${formatRupees(f.since.price)}: ${MOVED[f.since.verdict]}`, line: "4 weeks before, 4 weeks after.", quiet: true };
  if (f.since) return null;
  switch (r.say) {
    case "try_price": return { title: `Try ${formatRupees(r.tryPricePaise!)}`, line: "Ordered a lot, but little is left on it.", act: "use" };
    case "fix_the_food": return { title: "Fix the food first", line: `${food}Ordered a lot.`.trim(), act: "call" };
    case "show_it_more": return { title: "Few order it", line: "It leaves good money. A better photo may help." };
    case "think_of_dropping": return { title: "Few order it", line: `${food}Little is left on it.`.trim() };
    default: return null;
  }
}
/** "9 of 10": the true numbers up to ten, else the share of ten. */
export const likedWords = (l: { yes: number; of: number } | null): string => (!l ? "–" : l.of <= 10 ? `${l.yes} of ${l.of}` : `${Math.round((l.yes / l.of) * 10)} of 10`);

export type Cook = { mode: "batch" | "to_order"; full: string; small: string; cook: string; hold: string };
export const cookOf = (c: CookNow | null): Cook => ({ mode: c?.mode ?? "batch", full: String(c?.portionsPerBatch ?? ""), small: String(c?.smallestBatch ?? ""), cook: String(c?.cookMin ?? ""), hold: String(c?.holdMin ?? "") });
export function cookProblem(c: Cook): string | null {
  if (c.mode === "to_order") return null;
  const [full, small, cook, hold] = [c.full, c.small, c.cook, c.hold].map((x) => (x === "" ? NaN : Number(x)));
  if ([full, small, cook, hold].some(Number.isNaN)) return "Fill in all four.";
  return full < 1 || small < 1 || hold < 1 ? "Type a number above 0." : small > full ? "The smallest pot cannot be larger than the full one." : cook > 720 || hold > 1440 ? "That is too many minutes." : null;
}
/** Null when it is saved, else the line to show. What is not given stays as it is. */
export async function saveDishAi(c: Rpc, dish: string, x: { costPaise?: number; cook?: Cook }): Promise<string | null> {
  const k = x.cook, card = k ? (k.mode === "to_order" ? { mode: k.mode } : { mode: k.mode, full_pot: Number(k.full), small_pot: Number(k.small), cook_min: Number(k.cook), hold_min: Number(k.hold) }) : null;
  const { data, error } = await c.rpc("dish_ai_save_v1", { p_dish: dish, p_cost_paise: x.costPaise ?? null, p_card: card });
  const a = data as { ok?: boolean; message?: string } | null;
  return !error && a?.ok ? null : a?.message ?? "Could not save. Tap Save again.";
}
