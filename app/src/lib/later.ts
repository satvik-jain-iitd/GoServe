// An order for later (CR-0147, part 7). When the kitchen is busy the bill offers the first half hour that still has room, 45 to 90 minutes from now; the customer chooses, nothing is chosen for him.
// The rule is the copied logic (src/brain/nudge*): how busy, which half hours, how full. Without the server's answer nothing of it shows.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DecisionLine } from "../brain/diary";
import { nudge, type NudgeSeen } from "../brain/nudge";
import { NUDGE_PARAMS } from "../brain/nudge.params";
import { nudgeLine } from "../brain/nudgeLine";
import { nudgeRush } from "../brain/nudgeRush";
import { nudgeSlotLoad } from "../brain/nudgeSlotLoad";
import { nudgeSlots, type NudgeHours } from "../brain/nudgeSlots";
import { indiaClock } from "./aiKitchen";

type Rpc = Pick<SupabaseClient, "rpc">;
export type Offer = { now: string; state: "open" | "slow" | "closed" | null; waiting: number | null; riders: number | null; hours: NudgeHours; booked: Record<string, number>; nowMin: number };
export async function readOffer(c: Rpc, kitchen: string): Promise<Offer | null> { const { data, error } = await c.rpc("later_offer_v1", { p_kitchen: kitchen }), a = data as Offer | null; return error || !a?.now || !a.hours ? null : { ...a, booked: a.booked ?? {} }; }

/** "45 min", "1 hour", "75 min": the wait to the start of the half hour, to the quarter hour. */
const about = (min: number): string => { const q = Math.max(15, Math.round(min / 15) * 15); return q === 60 ? "1 hour" : `${q} min`; };
export type Later = { from: string; now: string; later: string; line: DecisionLine | null };   // from: the start of the half hour, as it is sent. now, later: the two answers on the bill. line: what the rule saw, for the owner's score
export function laterOf(a: Offer, kitchen: string): Later | null {
  const P = NUDGE_PARAMS, rush = nudgeRush(a.state ? { kitchenId: kitchen, state: a.state, waiting: a.waiting ?? 0, riders: a.riders ?? 0, updatedAt: a.now } : null, a.now, P);
  const booked = new Map(Object.entries(a.booked).map(([at, n]) => [Date.parse(at), n]));
  const seen: NudgeSeen = { now: a.now, kitchenId: kitchen, rush, cartForNow: true, shownToday: 0, slots: nudgeSlots(a.now, a.hours, P).map((s) => ({ ...s, room: nudgeSlotLoad(booked.get(Date.parse(s.from)) ?? 0, null, P).room })) };
  const d = nudge(seen, P);
  if (!d.chose.show || !d.chose.slotFrom) return null;
  const line = nudgeLine(`nudge:${kitchen}:${a.now}`, seen, d, true);
  return { from: new Date(d.chose.slotFrom).toISOString(), now: `Now, ${a.nowMin} min`, later: `In about ${about((Date.parse(d.chose.slotFrom) - Date.parse(a.now)) / 60_000)}`, line: "refused" in line ? null : line };
}
/** What was offered, kept for the owner's score; and what the customer answered. Neither holds up an order. */
export function keepOffer(c: Rpc, l: DecisionLine): void { void Promise.resolve(c.rpc("save_nudge_line_v1", { p_line: { id: l.id, kind: l.kind, at: l.at, kitchen_id: l.kitchenId, seen: l.seen, rule_version: l.ruleVersion, chose: l.chose } })).catch(() => undefined); }
export function keepAnswer(c: Rpc, l: DecisionLine, order: string, later: boolean): void { void Promise.resolve(c.rpc("answer_nudge_line_v1", { p_id: l.id, p_answer: later ? "took_later" : "took_now", p_order: order })).catch(() => undefined); }

/** The customer's own order: the time he asked for, or null. */
export async function myLater(c: Rpc, order: string): Promise<string | null> { const { data, error } = await c.rpc("my_later_v1", { p_order: order }); return !error && typeof data === "string" ? data : null; }
/** The kitchen's orders with a time. */
export type KitchenLater = Record<string, { time: string; note: string }>;
export async function kitchenLater(c: Rpc, kitchen: string): Promise<KitchenLater> {
  const { data, error } = await c.rpc("kitchen_later_v1", { p_kitchen: kitchen }), rows = (error || !Array.isArray(data) ? [] : data) as { id: string; for: string; start: string }[];
  return Object.fromEntries(rows.map((r) => [r.id, { time: `For ${indiaClock(r.for)}`, note: `Start at ${indiaClock(r.start)}. The rider comes then.` }]));
}
