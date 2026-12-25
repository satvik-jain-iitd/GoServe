// Stage 9 (CR-0139, CR-0140): the kitchen's day ahead and the count of what is left. The rules are the copied logic (src/brain); here stand the read, the words and the save.
// Nothing shows without data: no forecast before three of the last four same weekdays are there, no start time without How it is cooked.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CookCard } from "../brain/cookCard";
import { cookDemandOf } from "../brain/cookDemand";
import { cookPlan, type CookLine } from "../brain/cookPlan";
import { COOK_PLAN_PARAMS } from "../brain/cookPlan.params";
import { cookWavesOf } from "../brain/cookWaves";
import { FORECAST_PARAMS } from "../brain/forecast.params";
import { forecastDemandOf } from "../brain/forecastDemand";
import { forecastMedian } from "../brain/forecastMedian";
import { slotOf, slotsOfDay, type SlotForecast } from "../brain/time";
import { wasteLineProblem, type WasteFate } from "../brain/wasteLine";

type Rpc = Pick<SupabaseClient, "rpc">;
type Slots = Record<string, number>;
export type Count = { dish: string; cooked: number; left: number; went: WasteFate | null; at: string };
export type KitchenAi = { day: string; orders: Slots; dishes: Record<string, Slots>; special: { day: string; kind: string }[]; cards: CookCard[]; pots: number | null; sold: Record<string, number>; kept: Record<string, number>; counts: Count[] };

/** Null when the server has no AI part, or did not answer: then nothing of it shows. */
export async function readKitchenAi(c: Rpc, kitchen: string): Promise<KitchenAi | null> {
  const { data, error } = await c.rpc("kitchen_ai_v1", { p_kitchen: kitchen });
  const a = data as KitchenAi | null;
  return error || !a?.day || !a.orders ? null : a;
}

/** "8 to 9 pm", "11 am to 12 pm" */
export function hours(fromHour: number, toHour: number): string {
  const h = (n: number) => n % 12 || 12, half = (n: number) => (n % 24 < 12 ? "am" : "pm");
  return half(fromHour) === half(toHour) ? `${h(fromHour)} to ${h(toHour)} ${half(toHour)}` : `${h(fromHour)} ${half(fromHour)} to ${h(toHour)} ${half(toHour)}`;
}
const indiaHour = (at: string) => new Date(Date.parse(at) + 330 * 60_000).getUTCHours();
export const indiaClock = (at: string | number): string => { const d = new Date((typeof at === "number" ? at : Date.parse(at)) + 330 * 60_000), h = d.getUTCHours(); return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

export type Pot = CookLine & { forHours: string };
export type DayAhead = { orders: number; busiest: string; plates: Record<string, number>; starts: Record<string, string>; pots: Pot[] };
/** The guess for today and the pots it asks for; null while there are too few days to say anything. */
export function dayAhead(a: KitchenAi, kitchen: string, names: Record<string, string> = {}): DayAhead | null {
  const now = slotOf(`${a.day}T00`).from, skip = new Set(a.special.map((s) => s.day)), open = Object.keys(a.orders);
  if (skip.has(a.day)) return null;   // a festival is planned by hand, never guessed (forecastSpecial)
  const guess = (of: SlotForecast["of"], n: Slots): SlotForecast[] => {
    const past = open.map((slot) => forecastDemandOf({ kitchenId: kitchen, slot, of, count: n[slot] ?? 0 }, null));
    return slotsOfDay(a.day).flatMap(({ key }) => { const c = forecastMedian({ now, kitchenId: kitchen, slot: key, of, past }, FORECAST_PARAMS, skip).chose; return "mid" in c && Math.floor(c.hi + 0.5) > 0 ? [{ kitchenId: kitchen, slot: key, of, mid: c.mid, lo: c.lo, hi: c.hi, days: c.days }] : []; });
  };
  const total = guess("orders", a.orders), sum = total.reduce((n, s) => n + s.mid, 0);
  if (Math.round(sum) < 1) return null;
  const top = total.reduce((x, s) => (s.mid > x.mid ? s : x)), h = slotOf(top.slot).hour;
  const demand = cookDemandOf(Object.entries(a.dishes).flatMap(([id, n]) => guess(`dish:${id}`, n)), kitchen);
  const cards = new Map(a.cards.map((c) => [c.dishId, c])), nameOf = (id: string) => names[id] ?? cards.get(id)?.dishName ?? id;
  const plan = cookPlan({ now, kitchenId: kitchen, day: a.day, potLimit: a.pots, dishes: Object.keys(demand).sort().map((id) => ({ dishId: id, dishName: nameOf(id), card: cards.get(id) ?? null, demand: demand[id] })) }, COOK_PLAN_PARAMS).chose;
  const plates: Record<string, number> = {}, starts: Record<string, string> = {};
  for (const [id, d] of Object.entries(demand)) { const n = Math.round(d.reduce((x, s) => x + s.portions, 0)); if (n > 0) plates[id] = n; }
  const pots = plan.lines.map((l): Pot => {
    const w = cookWavesOf(demand[l.dishId], cards.get(l.dishId)!, COOK_PLAN_PARAMS.leadMin).find((x) => x.startBy === l.startBy);
    starts[l.dishId] ??= l.startBy;   // the lines stand in the order of time: the first one is the first pot
    return { ...l, forHours: w ? hours(indiaHour(w.from), indiaHour(w.to)) : "" };
  });
  return { orders: Math.round(sum), busiest: hours(h, (h + 1) % 24), plates, starts, pots };
}
export const platesLine = (d: DayAhead, id: string): string | null => { const n = d.plates[id]; return n ? `About ${n} ${n === 1 ? "plate" : "plates"}${d.starts[id] ? ` · start ${indiaClock(d.starts[id])}` : ""}` : null; };
const SOON = 5 * 60_000;
/** The pot to start now: from 5 minutes before its time until it had to be ready. A dish that is off asks for nothing. */
export const potNow = (d: DayAhead, now: number, off: Set<string>): Pot | null => d.pots.find((p) => !off.has(p.dishId) && now >= Date.parse(p.startBy) - SOON && now < Date.parse(p.readyBy)) ?? null;

// --- What is left? ---
export const FATES: [WasteFate, string, string][] = [["staff_meal", "Staff eat it", "staff eat them"], ["given_away", "Given away", "given away"], ["kept", "Kept for tomorrow", "kept for tomorrow"], ["thrown", "Thrown away", "thrown away"]];
export type LeftRow = { dish: string; name: string; image: string | null; sold: number; kept: number; left: number; cooked: number; own: WasteFate | null; fixed: boolean };   // own: an answer of its own; fixed: Cooked was corrected by hand
/** The dishes to count: sold today, or kept from yesterday. What is made for each order leaves nothing in a pot. */
export function leftRows(a: KitchenAi, dishes: { id: string; name: string; image_url?: string | null }[]): LeftRow[] {
  const toOrder = new Set(a.cards.filter((c) => c.mode === "to_order").map((c) => c.dishId)), last = new Map(a.counts.map((c) => [c.dish, c]));
  return dishes.filter((d) => !toOrder.has(d.id) && ((a.sold[d.id] ?? 0) > 0 || (a.kept[d.id] ?? 0) > 0 || last.has(d.id))).map((d) => {
    const sold = a.sold[d.id] ?? 0, kept = a.kept[d.id] ?? 0, c = last.get(d.id), left = c?.left ?? 0;
    return { dish: d.id, name: d.name, image: d.image_url ?? null, sold, kept, left, cooked: c?.cooked ?? cookedOf(sold, left, kept), own: c?.went ?? null, fixed: !!c && c.cooked !== cookedOf(sold, left, kept) };
  }).sort((x, y) => y.sold - x.sold);
}
/** Cooked fills itself: what was sold and what is left, less what stood there from yesterday. */
export const cookedOf = (sold: number, left: number, kept: number): number => Math.max(0, sold + left - kept);
export const setLeft = (r: LeftRow, left: number): LeftRow => { const n = Math.max(0, left); return { ...r, left: n, cooked: r.fixed ? Math.max(r.cooked, n - r.kept) : cookedOf(r.sold, n, r.kept) }; };
export const setCooked = (r: LeftRow, cooked: number): LeftRow => { const n = Math.max(0, cooked, r.left - r.kept); return { ...r, cooked: n, fixed: n !== cookedOf(r.sold, r.left, r.kept) }; };
export const platesLeft = (n: number): string => `${n} ${n === 1 ? "plate" : "plates"}`;
/** "Counted at 11:20 pm · staff eat them" */
export function countedLine(counts: Count[]): string {
  const at = counts.map((c) => c.at).sort().at(-1)!, went = [...new Set(counts.filter((c) => c.left > 0).map((c) => c.went))];
  return `Counted at ${indiaClock(at)}${went.length === 1 ? ` · ${FATES.find(([k]) => k === went[0])?.[2]}` : ""}`;
}
/** Null when it is saved, else the line to show. */
export async function saveLeft(c: Rpc, kitchen: string, day: string, rows: LeftRow[], all: WasteFate | null): Promise<string | null> {
  const lines = rows.map((r) => ({ dish: r.dish, cooked: r.cooked, left: r.left, went: r.left > 0 ? r.own ?? all : null }));
  for (const [i, l] of lines.entries()) { const p = wasteLineProblem({ kitchenId: kitchen, day, slot: "day", dishId: l.dish, dishName: rows[i].name, cooked: l.cooked, left: l.left, went: l.went }, rows[i].kept); if (p) return l.left > 0 && !l.went ? "Say where the plates go." : p; }
  const { data, error } = await c.rpc("kitchen_left_save_v1", { p_kitchen: kitchen, p_lines: lines });
  const a = data as { ok?: boolean; message?: string } | null;
  return !error && a?.ok ? null : a?.message ?? "Could not save. Tap Save again.";
}
