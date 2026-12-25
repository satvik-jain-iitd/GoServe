// Stage 9 (CR-0143): what a day's page adds to its numbers, the orders we could not take, and where to open next. The rules are the copied logic (src/brain); here stand the reads and the words.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LostDemandKind, LostDemandLine } from "../brain/lostDemand";
import { LOST_DEMAND_PARAMS } from "../brain/lostDemand.params";
import { lostDemandRecovered, type LostDemandOrder } from "../brain/lostDemandRecovered";
import { lostDemandUnique } from "../brain/lostDemandUnique";
import { NEXT_KITCHEN_PARAMS } from "../brain/nextKitchen.params";
import { nextKitchenPick, type NextKitchenPicked } from "../brain/nextKitchenPick";
import type { NextKitchenPinDay } from "../brain/nextKitchenPinDays";
import type { NextKitchenPlace } from "../brain/nextKitchenPlaceScore";
import { nextKitchenMetres, type NextKitchenKitchen, type NextKitchenPoint } from "../brain/nextKitchenServed";
import { istHourOf } from "../brain/time";
import { hours } from "./aiKitchen";
import type { StaffSign } from "../ui/Staff";
import type { KitchenRow } from "./admin";

type Rpc = Pick<SupabaseClient, "rpc">;
export type DayAi = { day: string; ended: { who: string; why: string; n: number }[]; no_ready: { kitchen_id: string; kitchen: string; n: number }[]; dark: { rider_id: string; name: string | null; from: string; to: string }[]; plates: number; left: number };
export type MissedRead = { lines: LostDemandLine[]; orders: LostDemandOrder[]; dishes: Record<string, string> };
export type NextRead = { pinDays: NextKitchenPinDay[]; centres: Record<string, NextKitchenPoint>; waiting: Record<string, number>; places: NextKitchenPlace[] };
/** Null when the server has no AI part, or did not answer: then nothing of it shows. */
const read = async <T extends object>(c: Rpc, name: string, args: object | undefined, has: keyof T): Promise<T | null> => { const { data, error } = await c.rpc(name, args); return error || !data || typeof data !== "object" || !(has in data) ? null : (data as T); };
export const readDayAi = (c: Rpc, day: string) => read<DayAi>(c, "admin_ai_day_v1", { p_day: day }, "ended");
export const readMissed = (c: Rpc, from: string, to: string) => read<MissedRead>(c, "admin_missed_v1", { p_from: from, p_to: to }, "lines");
export const readNext = (c: Rpc) => read<NextRead>(c, "admin_next_v1", undefined, "pinDays");

/** The orders we really missed. Too far counts from the look: nobody can go further there. A closed kitchen counts when he asked to be told or tried to order; the rest when he stood at the bill.
 *  Tries within 30 minutes are one order, and whoever ordered within 30 minutes after was not lost. */
export function missedOf(m: MissedRead): LostDemandLine[] {
  const real = m.lines.filter((l) => l.kind === "not_served" || (l.kind === "kitchen_closed" ? l.stage !== "look" : l.stage === "bill" || l.stage === "place"));
  return lostDemandRecovered(lostDemandUnique(real, LOST_DEMAND_PARAMS), m.orders, LOST_DEMAND_PARAMS).filter((l) => !l.kitchenRecovered);
}
const KINDS: [LostDemandKind, string, string, StaffSign][] = [["not_served", "too far", "Too far from a kitchen", "place"], ["kitchen_closed", "closed", "The kitchen was closed", "clock"], ["sold_out", "sold out", "A dish was sold out", "bowl"], ["too_busy", "too busy", "The kitchen was too busy", "flame"], ["paused", "paused", "Orders were stopped", "off"], ["day_cap", "over the limit", "Too many orders by one person", "user"]];
const of = (l: LostDemandLine[], k: LostDemandKind) => l.filter((x) => x.kind === k);
export const missedTitle = (n: number): string => `${n} ${n === 1 ? "order" : "orders"} we could not take`;
/** "3 too far · 2 closed · 1 sold out" */
export const missedSub = (l: LostDemandLine[]): string => KINDS.map(([k, w]) => [of(l, k).length, w] as const).filter(([n]) => n > 0).map(([n, w]) => `${n} ${w}`).join(" · ");
const most = <T,>(l: T[]): [T, number] | null => { const n = new Map<T, number>(); l.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1)); return [...n].sort((a, b) => b[1] - a[1])[0] ?? null; };
export type Why = { sign: StaffSign; title: string; sub?: string; n: number };
export function missedWhy(l: LostDemandLine[], dishes: Record<string, string>): Why[] {
  return KINDS.flatMap(([k, , title, sign]) => {
    const mine = of(l, k); if (!mine.length) return [];
    let sub: string | undefined;
    if (k === "not_served") { const p = most(mine.flatMap((x) => (x.pin ? [x.pin] : []))); if (p && p[1] >= NEXT_KITCHEN_PARAMS.privacyFloor) sub = `Most in ${p[0]}`; }
    if (k === "kitchen_closed") { const h = most(mine.map((x) => istHourOf(x.at))); if (h && h[1] > 1) sub = `Most from ${hours(h[0], (h[0] + 1) % 24)}`; }
    if (k === "sold_out") { const d = most(mine.flatMap((x) => (x.dishes.length === 1 ? [x.dishes[0].id] : []))); if (d && dishes[d[0]]) sub = `${dishes[d[0]]} ${d[1] === 1 ? "once" : `${d[1]} times`}`; }
    return [{ sign, title, sub, n: mine.length }];
  });
}
export type Bubble = { lat: number; lng: number; n: number | null };   // null: fewer than three people; the place shows, the number does not
export function bubblesOf(l: LostDemandLine[], centres: Record<string, NextKitchenPoint>): Bubble[] {
  const n = new Map<string, number>(); of(l, "not_served").forEach((x) => x.pin && n.set(x.pin, (n.get(x.pin) ?? 0) + 1));
  return [...n].flatMap(([pin, c]) => (centres[pin] ? [{ ...centres[pin], n: c < NEXT_KITCHEN_PARAMS.privacyFloor ? null : c }] : []));
}

const kitchensOf = (k: KitchenRow[]): NextKitchenKitchen[] => k.filter((x) => x.active).map((x) => ({ id: x.id, pinCodes: x.pin_codes, lat: x.lat ?? null, lng: x.lng ?? null, radiusM: x.radius_m ?? null }));
export const rankedOf = (n: NextRead, k: KitchenRow[], now: number): NextKitchenPicked[] => nextKitchenPick({ now: new Date(now).toISOString(), pinDays: n.pinDays, centres: n.centres, kitchens: kitchensOf(k), places: n.places }, NEXT_KITCHEN_PARAMS).ranked;
const band = (b: { lo: number; hi: number }) => [Math.round(b.lo), Math.round(b.hi)];
export const bandLine = (b: { lo: number; hi: number }): string => { const [lo, hi] = band(b); return hi === 0 ? "Less than 1 order a day" : `About ${lo} to ${hi} orders a day`; };
export const bandShort = (b: { lo: number; hi: number }): string => { const [lo, hi] = band(b); return hi === 0 ? "Under 1" : `${lo} to ${hi}`; };
export const REACH = NEXT_KITCHEN_PARAMS.reachM;
export const metres = nextKitchenMetres;
export const farWords = (m: number): string => (m < 1000 ? `${Math.max(100, Math.round(m / 100) * 100)} m` : m < 10_000 ? `${(m / 1000).toFixed(1).replace(/\.0$/, "")} km` : `${Math.round(m / 1000)} km`);
export function nearest(at: NextKitchenPoint, k: KitchenRow[]): string | null {
  const l = k.filter((x) => x.active && x.lat != null && x.lng != null).map((x) => ({ name: x.name, m: metres(at, { lat: x.lat!, lng: x.lng! }) })).sort((a, b) => a.m - b.m)[0];
  return l ? `${l.name} · ${farWords(l.m)}` : null;
}
/** The pins inside the ring where people wait for our word although a kitchen reaches them by now. */
export function readyToTell(at: NextKitchenPoint, n: NextRead, k: KitchenRow[]): { pins: string[]; people: number } {
  const ks = kitchensOf(k), pins = Object.keys(n.waiting).filter((p) => { const c = n.centres[p]; return c && metres(at, c) <= REACH && ks.some((x) => x.pinCodes.includes(p) || (x.lat !== null && x.lng !== null && metres(c, { lat: x.lat, lng: x.lng }) <= (x.radiusM ?? 3000))); });
  return { pins, people: pins.reduce((s, p) => s + n.waiting[p], 0) };
}
type Answer = { ok?: boolean; message?: string } | null;
const said = async (p: PromiseLike<{ data: unknown; error: unknown }>, or: string): Promise<string | null> => { const { data, error } = await p; const a = data as Answer; return !error && a?.ok ? null : a?.message ?? or; };
export const addPlace = (c: Rpc, name: string, at: NextKitchenPoint, rupees: number) => said(c.rpc("candidate_place_add_v1", { p_name: name.trim(), p_lat: at.lat, p_lng: at.lng, p_rent_paise: Math.round(rupees * 100), p_note: null }), "Could not save. Tap Save again.");
export const removePlace = (c: Rpc, id: string) => said(c.rpc("candidate_place_remove_v1", { p_id: id }), "Could not remove it. Try again.");
export async function tellArea(c: Rpc, pins: string[], place: string): Promise<string | null> { for (const p of pins) { const no = await said(c.rpc("area_open_v1", { p_pin: p, p_place: place.trim() }), "Could not send it. Try again."); if (no) return no; } return null; }

// --- Why orders ended, and what is missing ---
const WHY: Record<string, [string, StaffSign]> = {
  "customer:mistake": ["Ordered by mistake", "retry"], "customer:too_long": ["It takes too long", "clock"], "customer:changed_mind": ["Changed the mind", "user"], "customer:other": ["Something else", "chat"], "customer:unsaid": ["No reason given", "user"],
  "kitchen:sold_out": ["A dish was sold out", "bowl"], "kitchen:too_many": ["Too many orders", "many"], "kitchen:no_power": ["No gas or power", "plug"], "kitchen:closing": ["Closing now", "clock"], "kitchen:no_staff": ["Not enough staff", "people"], "kitchen:other": ["Something else", "chat"],
  "rider:nobody": ["Nobody at the door", "door"], "rider:no_answer": ["Does not answer", "mute"], "rider:refused": ["Did not take it", "close"], "rider:wrong_address": ["Wrong address", "pinq"], "rider:spilled": ["The food spilled", "drop"], "rider:other": ["Something else", "chat"],
  "admin:cannot_cook": ["Kitchen cannot cook it", "hat"], "admin:customer_asked": ["The customer asked", "user"], "admin:no_rider": ["No rider free", "bike"], "admin:wrong_address": ["Wrong address", "pinq"], "admin:twice": ["Ordered twice", "copy"], "admin:other": ["Something else", "chat"],
  "none:no_answer_kitchen": ["The kitchen did not answer", "bell"],
};
const BY: Record<string, string> = { customer: "Said by the customer", kitchen: "Said by the kitchen", rider: "Said by the rider", admin: "Cancelled by you", none: "Ended by itself" };
export const endedRows = (d: DayAi): Why[] => d.ended.map((e) => { const [title, sign] = WHY[`${e.who}:${e.why}`] ?? ["No reason given", "chat"]; return { sign, title, sub: BY[e.who], n: e.n }; });
export const leftOf100 = (d: DayAi): string | null => (d.plates > 0 ? String(Math.round((d.left / d.plates) * 100)) : null);
