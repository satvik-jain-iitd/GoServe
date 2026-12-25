// F3-S13: 15 made-up orders, each with exactly the findings the health rules must give.
// Plain data, so JSON.stringify can hand it to the SQL test (F3-S19). No real name, phone or address.
// All on 2026-12-10 at kitchen k-hsr; pings near (25.61, 85.14), accuracy 12 m, unless the case says else.
// Never change a rule to fit a case: tune the case until it holds only its one mark.
import type { HealthCheckName, HealthOrder, HealthPing, HealthStep } from "../health";

export type HealthGoldenCase = { id: string; madeUp: true; why: string; order: HealthOrder; want: HealthCheckName[] };

const T0 = Date.parse("2026-12-10T13:00:00+05:30");
/** India 13:00 plus minutes and seconds, as an ISO time. */
const at = (min: number, s = 0) => new Date(T0 + (min * 60 + s) * 1000).toISOString();
const STEPS: Record<HealthStep, string> = {
  placed: at(0), accepted: at(1), preparing: at(2), ready: at(20), picked_up: at(25), arriving: at(38), delivered: at(42),
};
/** One ping every 10 s from `from` to `to` seconds after the pick-up (13:25), both in. */
const every10 = (from = 0, to = 17 * 60, ping: (s: number, i: number) => Partial<HealthPing> = () => ({})): HealthPing[] => {
  const out: HealthPing[] = [];
  for (let s = from, i = 0; s <= to; s += 10, i++) out.push({ at: at(25, s), lat: 25.61, lng: 85.14, accuracyM: 12, ...ping(s, i) });
  return out;
};
const order = (id: string, o: Partial<HealthOrder> = {}, steps: Partial<Record<HealthStep, string | undefined>> = {}): HealthOrder => {
  const all: Partial<Record<HealthStep, string>> = {};
  for (const [k, v] of Object.entries({ ...STEPS, ...steps })) if (v !== undefined) all[k as HealthStep] = v;
  return { orderId: id, kitchenId: "k-hsr", day: "2026-12-10", status: "delivered", closedWithoutCode: false, synthetic: false, pings: every10(), ...o, steps: all };
};
const g = (id: string, why: string, o: HealthOrder, want: HealthCheckName[]): HealthGoldenCase => ({ id, madeUp: true, why, order: o, want });

export const HEALTH_GOLDEN: HealthGoldenCase[] = [
  g("g-01", "clean: seven steps in order, a ping every 10 s", order("g-01"), []),
  g("g-02", "no arriving tap", order("g-02", {}, { arriving: undefined }), ["missing_step"]),
  g("g-03", "no ready and no arriving tap", order("g-03", {}, { ready: undefined, arriving: undefined }), ["missing_step", "missing_step"]),
  g("g-04", "no preparing, ready 35 s before accepted", order("g-04", {}, { preparing: undefined, accepted: at(10, 40), ready: at(10, 5) }), ["missing_step", "out_of_order"]),
  g("g-05", "ready tapped 10 s before the pick-up", order("g-05", {}, { ready: at(24, 50) }), ["ready_at_pickup"]),
  g("g-06", "arriving tapped 15 s before the door code", order("g-06", {}, { arriving: at(41, 45) }), ["arriving_at_door"]),
  g("g-07", "ready 40 s after accepted", order("g-07", {}, { preparing: at(1, 20), ready: at(1, 40) }), ["cook_too_short"]),
  g("g-08", "closed without the door code", order("g-08", { closedWithoutCode: true }), ["closed_without_code"]),
  g("g-09", "no ping in the ride", order("g-09", { pings: [] }), ["no_pings"]),
  g("g-10", "a 140 s silence in the ride", order("g-10", { pings: every10().filter((p) => { const s = (Date.parse(p.at) - Date.parse(at(25))) / 1000; return !(s > 300 && s < 440); }) }), ["ping_gap"]),
  g("g-11", "40 of 100 pings at 80 m", order("g-11", { pings: every10(10, 1000, (_s, i) => ({ accuracyM: i < 40 ? 80 : 12 })) }), ["weak_accuracy"]),
  g("g-12", "no ping has an accuracy number", order("g-12", { pings: every10(0, 17 * 60, () => ({ accuracyM: null })) }), ["accuracy_missing"]),
  g("g-13", "a 400 m hop in 10 s, then the rider stays there", order("g-13", { pings: every10(0, 17 * 60, (s) => ({ lat: s >= 310 ? 25.6136 : 25.61 })) }), ["ping_jump"]),
  g("g-14", "cancelled before the pick-up", order("g-14", { status: "cancelled", pings: [] }, { preparing: undefined, ready: undefined, picked_up: undefined, arriving: undefined, delivered: undefined }), []),
  g("g-15", "a made-up kitchen with a late ready tap", order("g-15", { synthetic: true }, { ready: at(24, 50) }), []),
];
