// The rider's day (CR-0117 to 0123, 0185): the door in the order he needs it (the landmark first), why he could not deliver, what customers said about him, and his yes to the place.
// The database holds the rules (20261226120000_rider_day.sql).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StaffSign } from "../ui/Staff";
import type { Order } from "./kitchen";

type Rpc = Pick<SupabaseClient, "rpc">;
const PLACE_WORD = /^(near|opp\.?|opposite|behind|beside|next to|in front|above|below|at|inside|outside|across|between)\b/i;
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The two lines of a door. The order's address holds the landmark once more ("Flat 4, near the park gate, Green Park"): it is taken out there, so nothing is read twice. Without a landmark the address is the large line. */
export function doorLines(o: { address?: string | null; landmark?: string | null }): { mark: string; line: string } {
  const address = (o.address ?? "").trim(), mark = (o.landmark ?? "").trim();
  if (!mark) return { mark: address, line: "" };
  const bare = mark.replace(/^near\s+(?=\S)/i, "").toLowerCase(), drop = new Set([bare, `near ${bare}`, mark.toLowerCase()]);
  const line = address.split(",").map((p) => p.trim()).filter((p) => p && !drop.has(p.toLowerCase())).join(", ");
  const whole = line.toLowerCase().includes(`near ${bare}`) ? line.replace(new RegExp(`,?\\s*near ${bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"), "").replace(/^,\s*/, "") : line;   // a landmark with a comma in it
  return { mark: PLACE_WORD.test(mark) ? up(mark) : `Near ${mark}`, line: whole };
}
/** "475 293": two groups are read out without a mistake. */
export const spoken = (code: string): string => (code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code);
export const mapsTo = (p: { lat?: number | null; lng?: number | null } | null | undefined): string | null => (typeof p?.lat === "number" && typeof p.lng === "number" ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=two-wheeler` : null);
export const phoneWords = (p: string): string => { const d = p.replace(/\D/g, "").slice(-10); return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : p; };
export const paidOnline = (o: Pick<Order, "payment_method" | "paid_at">): boolean => o.payment_method === "online" && !!o.paid_at;

export type RefuseCode = "nobody" | "no_answer" | "refused" | "wrong_address" | "spilled" | "other";
export const REFUSE_REASONS: [RefuseCode, StaffSign, string][] = [["nobody", "door", "Nobody at the door"], ["no_answer", "mute", "Does not answer"], ["refused", "hand", "Refused it"], ["wrong_address", "pinq", "Wrong address"], ["spilled", "drop", "Food spilled"], ["other", "pen", "Something else"]];
/** null when it is saved (also when an earlier tap had saved it), else the line to show. */
export async function sayNotDelivered(c: Rpc, order: string, code: RefuseCode, note: string): Promise<string | null> {
  const { data, error } = await c.rpc("rider_refused_v2", { p_order: order, p_code: code, p_note: code === "other" && note.trim() ? note.trim() : null });
  const a = data as { ok?: boolean; message?: string } | null;
  return !error && a?.ok ? null : a?.message ?? "Could not save. Tap Not delivered again.";
}
export const MONEY_REASONS: [string, StaffSign, string][] = [["says_already_paid", "paid", "Says it is already paid"], ["will_pay_later", "clock", "Will pay later"], ["did_not_have_money", "none", "Did not have the money"], ["other", "pen", "Something else"]];

export type RiderSaid = { orders: number; rider: number | null; loved: { reason: string; n: number }[]; better: { reason: string; n: number }[]; words: { stars: number; words: string; reasons: string[] }[] };
export async function readRiderSaid(c: Rpc): Promise<RiderSaid> { const { data, error } = await c.rpc("rider_said_v1"); if (error || !data) throw error ?? new Error("no answer"); return data as RiderSaid; }

export const PLACE_NOTICE = "rider-place@1";   // the version of the words on the page Your location; a new wording asks again only if the owner says so
/** Has he agreed that this app sends his place? A failed read is a no: the page then asks once more, which harms nobody. */
export async function placeAgreed(c: Rpc): Promise<boolean> { const { data, error } = await c.rpc("rider_place_yes_v1"); return !error && data === true; }
export async function agreePlace(c: Rpc): Promise<boolean> { const { data, error } = await c.rpc("consent_set_v1", { p_purpose: "R1", p_given: true, p_notice_version: PLACE_NOTICE }); return !error && (data as { ok?: boolean } | null)?.ok === true; }
