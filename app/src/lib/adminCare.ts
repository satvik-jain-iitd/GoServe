// Stage 9 (CR-0145, CR-0146): riders by the hour, the pin that looks wrong, the one quiet line on an order, and who decides. The rules are the copied logic (src/brain); here stand the reads and the words.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DecisionKind } from "../brain/diary";
import { DOOR_PARAMS } from "../brain/door.params";
import { doorMetres, type DoorPoint, type DoorRow } from "../brain/doorFix";
import { doorPlaces } from "../brain/doorPlaces";
import { doorStop } from "../brain/doorStop";
import { FORECAST_PARAMS } from "../brain/forecast.params";
import { forecastDemandOf } from "../brain/forecastDemand";
import { forecastMedian } from "../brain/forecastMedian";
import { pinGap } from "../brain/pinGap";
import { riskRule, type RiskReason } from "../brain/riskRule";
import { RISK_RULE_PARAMS } from "../brain/riskRule.params";
import { riskSignalsCheck, type RiskSignals } from "../brain/riskSignals";
import { ROSTER_PARAMS } from "../brain/roster.params";
import { rosterDayOf } from "../brain/rosterDay";
import { rosterOrdersBySlot } from "../brain/rosterForecast";
import { slotOf, slotsOfDay, type SlotForecast } from "../brain/time";
import { trueDoor } from "../brain/trueDoor";
import type { KitchenRow } from "./admin";
import { hours } from "./aiKitchen";

type Rpc = Pick<SupabaseClient, "rpc">;

// --- A4: riders by the hour ---
export type RidersAi = { day: string; orders: Record<string, Record<string, number>>; special: string[]; trip_min: number | null };
export async function readRidersAi(c: Rpc): Promise<RidersAi | null> { const { data, error } = await c.rpc("admin_riders_ai_v1"); const a = data as RidersAi | null; return error || !a?.day || !a.orders ? null : a; }
export type Hour = { from: number; to: number; words: string; need: number };
/** The hours of today that still come and have a forecast, with the riders each needs; empty while there are too few days to say anything, or on a festival. */
export function riderHours(a: RidersAi, kitchens: KitchenRow[], now: number): Hour[] {
  const special = new Set(a.special); if (special.has(a.day)) return [];
  const start = slotOf(`${a.day}T00`).from, days = Object.values(a.orders).flatMap((o) => Object.keys(o));
  const all = Object.entries(a.orders).flatMap(([k, o]) => {
    const past = days.map((slot) => forecastDemandOf({ kitchenId: k, slot, of: "orders" as const, count: o[slot] ?? 0 }, null));
    return slotsOfDay(a.day).flatMap(({ key }): SlotForecast[] => { const c = forecastMedian({ now: start, kitchenId: k, slot: key, of: "orders", past }, FORECAST_PARAMS, special).chose; return "mid" in c ? [{ kitchenId: k, slot: key, of: "orders", mid: c.mid, lo: c.lo, hi: c.hi, days: c.days }] : []; });
  });
  const by = rosterOrdersBySlot(all, a.day);
  if (!Object.values(by).some((n) => (n ?? 0) > 0)) return [];
  return rosterDayOf({ now: start, day: a.day, kitchens: kitchens.map((k) => ({ id: k.id, active: k.active, opensAt: k.opens_at ?? null, closesAt: k.closes_at ?? null })), ordersBySlot: by, tripMin: a.trip_min ?? ROSTER_PARAMS.tripMin }, ROSTER_PARAMS).flatMap(({ seen, decision }) => {
    const s = slotOf(seen.slot), to = Date.parse(s.from) + 3_600_000;
    return decision.chose.basis === "forecast" && to > now ? [{ from: Date.parse(s.from), to, words: hours(s.hour, (s.hour + 1) % 24), need: decision.chose.riders }] : [];
  });
}
/** The hour that lacks the most riders; the earlier one of two alike. Null when those online now are enough all day. */
export const shortHour = (h: Hour[], online: number): Hour | null => h.reduce<Hour | null>((x, y) => (y.need > online && y.need > (x?.need ?? 0) ? y : x), null);
/** Five hours round that one: what the page shows. */
export function hoursRound(h: Hour[], at: Hour): Hour[] { const i = h.indexOf(at), from = Math.max(0, Math.min(i - 2, h.length - 5)); return h.slice(from, from + 5); }
export const needTitle = (h: Hour): string => `${h.words} needs ${h.need} ${h.need === 1 ? "rider" : "riders"}`;
export const onlineWords = (n: number, now = false): string => `${n === 0 ? "Nobody is" : n === 1 ? "1 is" : `${n} are`} online${now ? " now" : ""}`;

// --- A3: the pin that looks wrong ---
type PinRow = { order: string; who: string; name: string | null; kitchen: string; pin: DoorPoint; fixes: DoorRow["fixes"]; arriving: string | null; delivered: string };
export type WrongPin = { order: string; name: string | null; kitchen: string; pin: DoorPoint; spot: DoorPoint; metres: number; stops: number };
export async function readWrongPins(c: Rpc): Promise<WrongPin[]> {
  const { data, error } = await c.rpc("admin_pins_v1"); if (error || !Array.isArray(data)) return [];
  const rows = data as PinRow[], of = new Map(rows.map((r) => [r.order, r]));
  return doorPlaces(rows.map((r) => ({ orderId: r.order, customerKey: r.who, pin: r.pin, fixes: r.fixes, arrivingAt: r.arriving, deliveredAt: r.delivered })), DOOR_PARAMS).flatMap((p): WrongPin[] => {
    const door = trueDoor(p.rows.flatMap((r) => { const s = doorStop(r, DOOR_PARAMS); return s ? [{ lat: s.lat, lng: s.lng, at: r.deliveredAt }] : []; }), DOOR_PARAMS), gap = pinGap(p.pin, door, DOOR_PARAMS), r = of.get(p.rows[0].orderId)!;
    return door && gap.verdict === "off" ? [{ order: r.order, name: r.name, kitchen: r.kitchen, pin: p.pin, spot: { lat: door.lat, lng: door.lng }, metres: Math.round(gap.metres! / 10) * 10, stops: door.stops }] : [];
  });
}
export async function answerPin(c: Rpc, p: WrongPin, use: boolean): Promise<string | null> {
  const { data, error } = await c.rpc("door_spot_set_v1", { p_order: p.order, p_used: use, p_lat: use ? p.spot.lat : null, p_lng: use ? p.spot.lng : null }), a = data as { ok?: boolean; message?: string } | null;
  return !error && a?.ok ? null : a?.message ?? "Could not save. Try again.";
}
/** For the rider's own live orders: where the last ones really stopped, once the admin said so. */
export async function readSpots(c: Rpc): Promise<Record<string, DoorPoint>> { const { data, error } = await c.rpc("rider_spots_v1"); return error || !data || typeof data !== "object" ? {} : (data as Record<string, DoorPoint>); }
export const apart = doorMetres;

// --- A6: worth a look ---
const RISK: Record<RiskReason, string> = { refused_before: "Refused at the door before", money_not_paid_before: "Did not pay once before", big_first_bill: "First order, large bill", many_orders_fast: "Many orders in one hour", late_first_order: "First order, late at night" };
/** Null for nearly every order. It is only read by the admin; it stops nothing. */
export async function readRisk(c: Rpc, order: string): Promise<string | null> {
  const { data, error } = await c.rpc("admin_risk_v1", { p_order: order }); if (error || !data || typeof data !== "object") return null;
  const { payAtDoor, ...signals } = data as RiskSignals & { payAtDoor?: boolean };
  if (payAtDoor === false || riskSignalsCheck(signals).length) return null;   // paid in the app: nothing to lose at the door
  const r = riskRule({ ...signals, now: new Date().toISOString() }, RISK_RULE_PARAMS).chose;
  return r.level === "low" ? null : `${RISK[r.reasons[0]]}. Only for you to read.`;
}
export type { DecisionKind };
