// The admin's day (CR-0124 to 0137, 0150, 0153, 0177): what needs him, the orders, one order, the city, the numbers, is everything working. The database holds the rules
// (20261227120000_admin_day.sql); here stand the reads, the taps and the words.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StaffSign } from "../ui/Staff";
import { clock, no4 } from "./kitchenDay";
import { formatRupees } from "./money";
import { reasonOf } from "./orderEnd";
import { MONEY_REASONS, REFUSE_REASONS, type RiderSaid } from "./riderDay";
import { riderShortName } from "./riderName";
import type { OrderBill } from "./orders";
import type { KitchenRow, RiderListRow } from "./admin";

type Rpc = Pick<SupabaseClient, "rpc">;
export const LIVE_STATES = ["placed", "accepted", "preparing", "ready", "out_for_delivery"];
export const isLive = (s: string): boolean => LIVE_STATES.includes(s);
const mins = (from: number, now: number) => Math.max(0, Math.floor((now - from) / 60_000));
export const first = (n: string | null | undefined, or = "The customer"): string => (n?.trim() ? riderShortName(n) : or);
export const dayWord = (at: number | string): string => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
export const longDay = (d: Date): string => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).replace(/^(\w+),? /, "$1, ");
export const time = (at: number): string => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).replace(/\s/g, " ").toLowerCase();   // India's clock, wherever the founder is

export type AdminRow = { id: string; kitchen_id: string; kitchen: string; name: string | null; status: string; total_paise: number; at: number; end: number | null; rider_id: string | null; refused: boolean };
export type Need =
  | { kind: "stopped"; at: string } | { kind: "photo"; kitchen_id: string; kitchen: string; object: string; at: number }
  | ({ order: string; name: string | null; kitchen: string } & ({ kind: "alarm"; alarm: string; mins: number | null } | { kind: "stars"; stars: number; about: "food" | "rider"; reason: string | null; dish: string | null } | { kind: "money"; reason: string; note: string | null; paise: number } | { kind: "back_stuck"; paise: number }));
export type Day = { needs: Need[]; orders: AdminRow[]; done: number; kitchens_open: number };
export async function readDay(c: Rpc): Promise<Day> { const { data, error } = await c.rpc("admin_orders_v1"); if (error || !data) throw error ?? new Error("no answer"); return data as Day; }

const STATE: Record<string, [string, StaffSign | "rider"]> = { placed: ["New", "bell"], accepted: ["Accepted", "bell"], preparing: ["Cooking", "hot"], ready: ["Ready", "bag"], out_for_delivery: ["On the way", "rider"], delivered: ["Delivered", "check"], cancelled: ["Cancelled", "close"] };
export const stateOf = (s: string): [string, StaffSign | "rider"] => STATE[s] ?? ["", "slip"];
/** What stands on the right of an order: its state and the minutes it lives, or when it ended. */
export const rowEnd = (o: AdminRow, now: number): [string, string, boolean] => [o.refused ? "Not delivered" : stateOf(o.status)[0], isLive(o.status) ? `${mins(o.at, now)} min` : time(o.end ?? o.at), o.status === "cancelled"];
const ALARM: Record<string, (m: string) => string> = { not_accepted: (m) => `Not accepted for ${m}`, not_ready: (m) => `Not ready, ${m} late`, no_rider: (m) => `No rider for ${m}`, rider_quiet: (m) => `The rider gives no sign, ${m}`, no_ping: (m) => `The rider's phone is quiet, ${m}`, slow: () => "Slow on the way" };
export const alarmTitle = (kind: string, m: number | null): string => (ALARM[kind] ?? (() => "Needs a look"))(`${m ?? 0} min`);
const moneyWord = (r: string, note: string | null) => (r === "other" && note ? note : MONEY_REASONS.find(([k]) => k === r)?.[2] ?? "No reason");
export function needWords(n: Need): { sign: StaffSign; title: string; sub: string } {
  switch (n.kind) {
    case "stopped": return { sign: "pulse", title: "Orders cannot come in", sub: `Since ${time(Date.parse(n.at))}. Tap to see what stopped` };
    case "photo": return { sign: "cam", title: "Photo of today's food", sub: `${n.kitchen} · new` };
    case "alarm": return { sign: "clock", title: alarmTitle(n.alarm, n.mins), sub: `${n.name ?? `No. ${no4(n.order)}`} · ${n.kitchen}` };
    case "stars": return { sign: "star", title: `${n.stars} ${n.stars === 1 ? "star" : "stars"}${n.reason ? `: ${reasonOf(n.reason)[1]}` : n.about === "rider" ? " for the rider" : " for the food"}`, sub: `${first(n.name)} · ${n.dish ?? n.kitchen}` };
    case "money": return { sign: "none", title: "Money not collected", sub: `${first(n.name)} · ${moneyWord(n.reason, n.note)} · ${formatRupees(n.paise)}` };
    case "back_stuck": return { sign: "back", title: "Money back did not go", sub: `${first(n.name)} · ${formatRupees(n.paise)}` };
  }
}

type SaidPart = { reasons: string[]; words: string | null; photos: string[]; dishes: string[] };
export type AdminOne = {
  id: string; status: string; items: { name: string; qty: number; price_paise?: number; extras_paise?: number }[]; bill: OrderBill | null; total_paise: number; at: number; address: string | null; landmark: string | null; note: string | null;
  name: string | null; phone: string | null; pay: string | null; paid_by: string | null; paid_at: number | null; money_due_reason: string | null; money_due_note: string | null; cancelled_by: string | null; cancel_reason: string | null; cancel_code: string | null; cancelled_at: number | null;
  refuse_code: string | null; refuse_note: string | null; kitchen: { id: string; name: string; phone: string | null }; rider: { id: string; name: string | null; phone: string | null } | null; alarm: { kind: string; mins: number | null } | null;
  food: number | null; rider_stars: number | null; said: { food?: SaidPart; rider?: SaidPart; cancel?: SaidPart }; asks: { stars: boolean; money: boolean }; back: { state: string; paise: number; by_hand: boolean; at: number; error: string | null } | null; steps: Record<string, number>;
};
export async function readOne(c: Rpc, id: string): Promise<AdminOne | null> { const { data, error } = await c.rpc("admin_order_v1", { p_order: id }); if (error) throw error; return (data ?? null) as AdminOne | null; }

/** The first name of who is told, and what a tap on Cancel order does with the money. */
export const cancelNext = (o: AdminOne): string => `${first(o.name)} and the kitchen are told now. ${o.paid_at ? `${formatRupees(o.total_paise)} goes back the way it was paid.` : "No money was taken."}`;
export type AdminNo = "cannot_cook" | "customer_asked" | "no_rider" | "wrong_address" | "twice" | "other";
export const ADMIN_NO: [AdminNo, StaffSign, string][] = [["cannot_cook", "hat", "Kitchen cannot cook it"], ["customer_asked", "user", "Customer asked"], ["no_rider", "bike", "No rider free"], ["wrong_address", "pinq", "Wrong address"], ["twice", "copy", "Ordered twice"], ["other", "pen", "Something else"]];
/** What the bill's last line says, with its amount. */
export function moneyLine(o: AdminOne): [string, number] {
  if (o.back && (o.back.state === "done" || o.back.state === "sent")) return ["Paid back", o.back.paise];
  if (o.back) return ["On its way back", o.back.paise];
  if (o.status === "cancelled") return o.refuse_code || o.cancel_reason === "refused_at_door" ? ["Not collected", o.total_paise] : o.paid_at ? ["Paid online", o.total_paise] : ["Nothing to pay", 0];
  if (o.paid_at || o.paid_by === "online") return ["Paid online", o.total_paise];
  if (o.status !== "delivered") return ["Cash at the door", o.total_paise];
  return o.paid_by === "upi_door" ? ["UPI collected", o.total_paise] : o.paid_by ? ["Cash collected", o.total_paise] : ["Not collected", o.total_paise];
}
export const refusedWord = (o: AdminOne): string => (o.refuse_code === "other" && o.refuse_note ? o.refuse_note : REFUSE_REASONS.find(([k]) => k === o.refuse_code)?.[2] ?? "Not handed over");
/** Who ended it and why, in his words. */
export function endedLines(o: AdminOne): [string, string] {
  const at = o.cancelled_at ? ` at ${time(o.cancelled_at)}` : "", who = first(o.name), told = `${who} was told at once.`;
  if (o.cancelled_by === "admin") return [`You cancelled it${at}`, `${o.cancel_code === "customer_asked" ? `${who} asked for it.` : o.cancel_code === "twice" ? "It was ordered twice." : `${(o.cancel_reason ?? "").replace(/[.!]?$/, "")}.`} ${told}`];
  if (o.cancelled_by === "customer") { const r = o.said.cancel?.reasons[0], w = o.said.cancel?.words; return [`${who} cancelled it${at}`, w ? `“${w}”` : r ? `${({ mistake: "Ordered by mistake", too_long: "It takes too long", changed_mind: "Changed the mind", other: "Another reason" } as Record<string, string>)[r] ?? "Another reason"}.` : "No reason given."]; }
  return [`${o.cancelled_by === "kitchen" ? "The kitchen" : "GoServe"} cancelled it${at}`, `${(o.cancel_reason ?? "No reason given").replace(/[.!]?$/, "")}. ${told}`];
}
/** What happened, with the times: every step that was, the one that runs (with the minutes since the order came, as in the list), and those that will come. */
export function story(o: AdminOne, now: number): { word: string; at: string; look: "" | "now" | "no" }[] {
  const S: [string, string][] = [["placed", "Placed"], ["accepted", "Accepted"], ["preparing", "Cooking"], ["ready", "Ready"], ["out_for_delivery", "On the way"], ["delivered", "Delivered"]];
  const KEY: Record<string, string[]> = { placed: ["placed"], accepted: ["accepted"], preparing: ["preparing"], ready: ["ready"], out_for_delivery: ["picked_up"], delivered: ["delivered"] };
  const when = (s: string) => (s === "placed" ? o.at : KEY[s].map((k) => o.steps[k]).find((x) => x !== undefined));
  const here = S.findIndex(([s]) => s === o.status);
  return S.flatMap(([s, word], i) => {
    const at = when(s);
    if (o.status === "cancelled") return at ? [{ word, at: time(at), look: "" as const }] : [];
    if (o.status === "delivered") return [{ word, at: at ? time(at) : "", look: "" as const }];
    return [i < here || (i === here && i === 0) ? { word, at: at ? time(at) : "", look: "" as const } : i === here ? { word, at: `${mins(o.at, now)} min`, look: "now" as const } : { word, at: "", look: "no" as const }];
  });
}
const answer = async (p: PromiseLike<{ data: unknown; error: unknown }>, or: string): Promise<string | null> => { const { data, error } = await p; const a = data as { ok?: boolean; message?: string } | null; return !error && a?.ok ? null : a?.message ?? or; };
export const cancelIt = (c: Rpc, id: string, code: AdminNo, words: string) => answer(c.rpc("admin_cancel_v1", { p_order: id, p_code: code, p_words: code === "other" ? words : null }), "Could not cancel. Tap it again.");
export const answered = (c: Rpc, id: string, kind: "stars" | "money") => answer(c.rpc("admin_answer_v1", { p_order: id, p_kind: kind }), "Could not save.");
export const moneyBack = (c: Rpc, id: string) => answer(c.rpc("admin_money_back_v1", { p_order: id }), "Could not save. Tap it again.");
export const moneyCame = (c: Rpc, id: string, how: "cash" | "upi_door") => answer(c.rpc("money_due_paid_v1", { p_order: id, p_method: how }), "Could not save. Tap it again.");
export const upiOk = (t: string): boolean => /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,40}$/i.test(t.trim());
export const upiLink = (id: string, name: string, paise: number, no: string): string => `upi://pay?${new URLSearchParams({ pa: id.trim(), pn: name, am: (paise / 100).toFixed(2), cu: "INR", tn: `GoServe ${no}` }).toString().replace(/\+/g, "%20")}`;

export type KState = "open" | "busy" | "closed" | "off";
export function kitchenState(k: KitchenRow, live: number, now: number): { state: KState; word: string; line: string } {
  if (!k.active) return { state: "off", word: "Off", line: "Customers cannot see it" };
  const h = (t?: string | null) => (t ? clock(t) : null), local = new Date(now + 330 * 60_000).toISOString().slice(11, 16), o = k.opens_at?.slice(0, 5), c = k.closes_at?.slice(0, 5);
  const outside = !!o && !!c && (o < c ? local < o || local >= c : local < o && local >= c);
  if (!k.open || outside) return { state: "closed", word: "Closed", line: live ? orders(live) : outside && h(k.opens_at) ? `Opens at ${h(k.opens_at)}` : "Closed by its staff" };
  if (k.busy_until && Date.parse(k.busy_until) > now) return { state: "busy", word: "Busy", line: `15 min more till ${time(Date.parse(k.busy_until)).replace(/ [ap]m$/, "")}` };
  return { state: "open", word: "Open", line: orders(live) };
}
const orders = (n: number) => (n === 0 ? "No live order" : `${n} live ${n === 1 ? "order" : "orders"}`);
export const showNumber = (p: string | null | undefined): string => { const d = (p ?? "").replace(/\D/g, "").slice(-10); return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : p ?? ""; };
export const kitchenHead = (k: KitchenRow, s: KState): string => (s === "closed" ? (k.opens_at ? `Opens at ${clock(k.opens_at)}` : "Closed now") : k.closes_at ? `Open till ${clock(k.closes_at)}` : "Open now");
/** What a rider does now: online with a delivery, online and free, or his number. */
export function riderDoes(r: RiderListRow, live: AdminRow[]): string {
  const his = live.filter((o) => o.rider_id === r.user_id), way = his.find((o) => o.status === "out_for_delivery") ?? his[0];
  if (way) return way.status === "out_for_delivery" ? `On the way to ${first(way.name, "a customer")}` : `Picks up at ${way.kitchen}`;
  return r.online ? "Waiting for a delivery" : showNumber(r.phone);
}
export type RiderDay = { today: number; week: number; said: RiderSaid | null };
export async function readRiderDay(c: Rpc, id: string): Promise<RiderDay> { const { data, error } = await c.rpc("admin_rider_v1", { p_user: id }); if (error || !data) throw error ?? new Error("no answer"); return data as RiderDay; }
export const kitchenLeaves = (c: Rpc, id: string) => answer(c.rpc("admin_kitchen_leaves_v1", { p_kitchen: id }), "Could not remove the kitchen. Try again.");
export const photoAnswer = (c: Rpc, kitchen: string, object: string, use: boolean) => answer(c.rpc("kitchen_photo_answer_v1", { p_kitchen: kitchen, p_object: object, p_use: use }), "Could not save. Tap it again.");

export type Numbers = { day: string; cash_paise: number; orders: number; delivered: number; live: number; cancelled: number; on_time: number; timed: number; door_min: number | null; food: number | null; riders: number | null; people: number; before: number; kitchens: { id: string; name: string; orders: number; delivered: number; cash_paise: number }[] };
export const indiaDay = (back = 0, now = Date.now()): string => new Date(now + 330 * 60_000 - back * 86_400_000).toISOString().slice(0, 10);
export async function readNumbers(c: Rpc, day: string): Promise<Numbers> { const { data, error } = await c.rpc("admin_numbers_v1", { p_day: day }); if (error || !data) throw error ?? new Error("no answer"); return data as Numbers; }

export type Working = { stopped_at: number | null; wrong: string[]; reach_s: number | null; kitchens: { id: string; name: string; phone: string | null; open: boolean; phones: number; seen: number | null; beats: boolean }[] };
export type Keys = { sms: boolean; code: boolean; online: boolean };
export type Check = { state: "ok" | "bad" | "look" | "later"; sign: StaffSign; title: string; line: string; phone?: string | null };
const ago = (ms: number) => { const m = Math.floor(ms / 60_000); return m < 1 ? "seen just now" : m < 60 ? `seen ${m} min ago` : m < 1440 ? `seen ${Math.floor(m / 60)} ${m < 120 ? "hour" : "hours"} ago` : `seen ${Math.floor(m / 1440)} ${m < 2880 ? "day" : "days"} ago`; };
/** w null: the server did not answer. keys null: it did not say which accounts it has. */
export function checks(w: Working | null, keys: Keys | null, now: number): Check[] {
  if (!w) return [{ state: "bad", sign: "base", title: "The menu and the orders", line: "No answer" }];
  const out: Check[] = [{ state: "ok", sign: "base", title: "The menu and the orders", line: "Where everything is kept" }];
  const stop = w.stopped_at;
  out.push(stop ? { state: "bad", sign: "slip", title: "Placing an order", line: `No answer for ${mins(stop, now)} ${mins(stop, now) === 1 ? "minute" : "minutes"}` } : { state: "ok", sign: "slip", title: "Placing an order", line: w.reach_s != null ? `Reaches the kitchen in ${Math.max(1, w.reach_s)} sec` : "No order in the last 7 days" });
  const alerts = w.wrong.includes("alerts");
  for (const k of w.kitchens) {
    const silent = k.beats && k.seen != null && k.open && now - k.seen > 3 * 60_000;
    out.push(k.phones === 0 ? { state: "look", sign: "bell", title: `${k.name} rings`, line: "No phone has alerts on", phone: k.phone }
      : silent || alerts ? { state: "look", sign: "bell", title: `${k.name} rings`, line: alerts ? "Alerts do not leave" : `No sign of its phone, ${ago(now - k.seen!)}`, phone: k.phone }
        : { state: "ok", sign: "bell", title: `${k.name} rings`, line: `${k.phones} ${k.phones === 1 ? "phone" : "phones"}${k.seen ? `, ${ago(now - k.seen)}` : ""}` });
  }
  if (keys) out.push(keys.sms ? { state: "ok", sign: "chat", title: "Codes by SMS", line: "Sent to every number" } : { state: "later", sign: "chat", title: "Codes by SMS", line: keys.code ? "The test code is used" : "Needs an SMS company" },
    keys.online ? { state: "ok", sign: "card", title: "Paying online", line: "UPI and cards" } : { state: "later", sign: "card", title: "Paying online", line: "Needs Razorpay's keys" });
  return out;
}
export function verdict(l: Check[]): { bad: boolean; n: number; title: string; line: string } {
  const bad = l.find((x) => x.state === "bad"), look = l.filter((x) => x.state === "look");
  if (bad?.sign === "base") return { bad: true, n: 1, title: "The app cannot be reached", line: "Nothing answers. Check your own internet first. Then send the details to the one who looks after the app." };
  if (bad) return { bad: true, n: 1 + look.length, title: "Orders cannot come in", line: "Placing an order has stopped. The menu still opens. Send the details to the one who looks after the app." };
  if (!look.length) return { bad: false, n: 0, title: "Everything works", line: "You need to do nothing." };
  const who = look.map((x) => x.title.replace(/ rings$/, "")), one = look.length === 1;
  return { bad: false, n: look.length, title: one ? "One thing needs you" : `${look.length} things need you`, line: `No phone rings in ${one ? who[0] : `${who.slice(0, -1).join(", ")} and ${who.at(-1)}`}. Orders come in, but nobody hears them.` };
}
export async function readWorking(c: Rpc): Promise<Working> { const { data, error } = await c.rpc("admin_working_v1"); if (error || !data) throw error ?? new Error("no answer"); return data as Working; }
export async function readKeys(base: string, key: string, token: string, get: typeof fetch = fetch): Promise<Keys | null> {
  try { const r = await get(`${base}/functions/v1/staff/ready`, { headers: { apikey: key, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) }); const j = r.ok ? await r.json() : null; return j?.ok ? { sms: j.sms === true, code: j.code === true, online: j.online === true } : null; } catch { return null; }
}
export const report = (l: Check[], now: number): string => [`GoServe, ${longDay(new Date(now))}, ${time(now)}`, ...l.map((x) => `${x.state === "ok" ? "Works" : x.state === "bad" ? "STOPPED" : x.state === "look" ? "Look" : "Not yet"}: ${x.title}. ${x.line}`)].join("\n");
