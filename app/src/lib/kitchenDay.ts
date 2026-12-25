// The kitchen's day (CR-0107 to 0111, 0114): the times on a slip, the reasons for a no and the words the customer will read, Open, Busy or Closed, and what customers said.
// The database holds the rules (20261226110000_kitchen_day.sql); decline() here only shows beforehand what kitchen_decline_v1 will write.
import type { SupabaseClient } from "@supabase/supabase-js";
import { distanceM } from "./geo";
import type { StaffSign } from "../ui/Staff";
import type { Order } from "./kitchen";
import { riderShortName } from "./riderName";

type Rpc = Pick<SupabaseClient, "rpc">;
export const no4 = (id: string): string => id.slice(0, 4);   // what the cook, the rider and the customer say to each other
const min = (ms: number) => Math.floor(ms / 60_000);
export const waitingMin = (o: Pick<Order, "created_at" | "paid_at">, now: number): number => Math.max(0, min(now - Date.parse(o.paid_at ?? o.created_at)));   // an order paid in the app begins to wait when the money is there

export type Left = { words: string; late: boolean; part: number } | null;
/** The minutes until the food must be ready. null: an order from before the server wrote that time. */
export function leftOf(o: { ready_by?: string | null; accepted_at?: string | null; created_at: string }, now: number): Left {
  if (!o.ready_by) return null;
  const by = Date.parse(o.ready_by), from = Date.parse(o.accepted_at ?? o.created_at), m = Math.ceil((by - now) / 60_000);
  if (now > by) { const late = min(now - by); return late === 0 ? { words: "Now", late: false, part: 1 } : { words: `${late} min late`, late: true, part: 1 }; }
  return { words: `${Math.max(1, m)} min left`, late: false, part: by > from ? (now - from) / (by - from) : 1 };
}
/** The slip that must go out first stands first. */
export const firstOut = <T extends { ready_by?: string | null; created_at: string }>(l: T[]): T[] => [...l].sort((a, b) => (a.ready_by ?? a.created_at).localeCompare(b.ready_by ?? b.created_at));

/** What the cook calls him: his first name, and "The rider" while he has none. Never a part of an id. */
export const riderCalled = (riders: { user_id: string; name: string | null }[], id: string | null | undefined): string => { const n = riders.find((r) => r.user_id === id)?.name?.trim(); return n ? riderShortName(n) : "The rider"; };
const HERE_M = 100, FRESH = 10 * 60_000, KMH = 18;
/** "Rahul is 3 min away", "Rahul is here"; without a fresh place only that he comes. */
export function riderWords(name: string, at: { lat?: number | null; lng?: number | null; updated_at?: string | null } | undefined, kitchen: { lat: number | null; lng: number | null }, now: number): string {
  if (at?.lat == null || at.lng == null || kitchen.lat == null || kitchen.lng == null || !at.updated_at || now - Date.parse(at.updated_at) > FRESH) return `${name} is coming`;
  const m = distanceM({ lat: at.lat, lng: at.lng }, { lat: kitchen.lat, lng: kitchen.lng });
  return m <= HERE_M ? `${name} is here` : `${name} is ${Math.max(1, Math.round((m / 1000 / KMH) * 60))} min away`;
}

export type NoCode = "sold_out" | "too_many" | "no_power" | "closing" | "no_staff" | "other";
export const NO_REASONS: [NoCode, StaffSign, string][] = [["sold_out", "gone", "A dish is sold out"], ["too_many", "many", "Too many orders"], ["no_power", "plug", "No gas or power"], ["closing", "clock", "Closing now"], ["no_staff", "people", "Not enough staff"], ["other", "pen", "Something else"]];
const both = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
export const OWN_MIN = 5, OWN_MAX = 160;
/** What the customer will read; null while something is still missing. */
export function customerReads(code: NoCode, dishes: string[], words: string): string | null {
  const own = words.trim().replace(/\s+/g, " ");
  switch (code) {
    case "sold_out": { if (!dishes.length) return null; const t = `Sorry, ${both([...dishes].sort())} ${dishes.length > 1 ? "are" : "is"} sold out today, so we cannot make this order.`; return t.length > 200 ? "Sorry, some of these dishes are sold out today, so we cannot make this order." : t; }
    case "too_many": return "Sorry, we have too many orders right now, so we cannot make this one.";
    case "no_power": return "Sorry, our gas or power is out, so we cannot make this order.";
    case "closing": return "Sorry, we are closing now, so we cannot make this order.";
    case "no_staff": return "Sorry, we do not have enough staff right now, so we cannot make this order.";
    case "other": return own.length >= OWN_MIN && own.length <= OWN_MAX ? own : null;
  }
}

export type KitchenState = "open" | "busy" | "closed";
export const clock = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
/** The time on a clock with its minutes, always: "9:00 am". */
export const timeOf = (d: Date): string => clock(`${d.getHours()}:${d.getMinutes()}`);
export type DayRow = { open: boolean; busyUntil: string | null; opensAt: string | null; closesAt: string | null; outside: boolean };
/** The state the customers live with, and the line that says what they see. outside: the clock is past the opening hours, whatever the switch says. */
export function dayState(k: DayRow, now: number): { state: KitchenState; title: string; line: string } {
  const busy = !!k.busyUntil && Date.parse(k.busyUntil) > now;
  if (!k.open) return { state: "closed", title: "The kitchen is closed", line: "Customers see Closed now. No order comes." };
  if (k.outside) return { state: "closed", title: "The kitchen is closed", line: k.opensAt ? `Customers can order from ${clock(k.opensAt)}.` : "Customers see Closed now. No order comes." };
  if (busy) {
    const until = new Date(k.busyUntil!), left = until.getTime() - now;
    return { state: "busy", title: "The kitchen is busy", line: `Customers see 15 minutes more, ${left > 50 * 60_000 ? "for the next hour" : `till ${clock(`${until.getHours()}:${until.getMinutes()}`)}`}.` };
  }
  return { state: "open", title: "The kitchen is open", line: k.closesAt ? `Customers can order till ${clock(k.closesAt)}.` : "Customers can order now." };
}

/** Before today's first hour: the page speaks of the day that comes, not of what is left. */
export const beforeOpening = (opensAt: string | null, now: number): boolean => { if (!opensAt) return false; const d = new Date(now), [h, m] = opensAt.split(":").map(Number); return d.getHours() * 60 + d.getMinutes() < h * 60 + m && d.getHours() >= 4; };   // until 4 at night it is still the evening before

export type Said = {
  orders: number; food: number | null; better: { reason: string; n: number; dish: string | null; dish_n: number | null }[]; loved: { reason: string; n: number }[];
  words: { stars: number; words: string; dish: string | null; reason: string | null; at: string }[];
};
export async function readSaid(c: Rpc, kitchen: string): Promise<Said> {
  const { data, error } = await c.rpc("kitchen_said_v1", { p_kitchen: kitchen });
  if (error || !data) throw error ?? new Error("no answer");
  return data as Said;
}
type Answer = { ok?: boolean; error?: string; message?: string } | null;
const lineOf = (a: Answer, failed: unknown): string | null => (!failed && a?.ok ? null : a?.message ?? "Could not save. Try again.");
export async function sayNo(c: Rpc, order: string, code: NoCode, dishes: string[], words: string): Promise<string | null> {
  const { data, error } = await c.rpc("kitchen_decline_v1", { p_order: order, p_code: code, p_dishes: code === "sold_out" ? dishes : [], p_words: code === "other" ? words.trim().replace(/\s+/g, " ") : null });
  return lineOf(data as Answer, error);
}
export async function takeCash(c: Rpc, rider: string, orders: string[], paise: number): Promise<string | null> {
  const { data, error } = await c.rpc("kitchen_handover_v2", { p_rider: rider, p_orders: orders, p_total_paise: paise });
  return lineOf(data as Answer, error);
}
