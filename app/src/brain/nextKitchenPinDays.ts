// 9-S02: per pin and India day, how many people looked but did not ask, and how many asked. Counts only, no person.
// One person counts once per pin, on the day of their newest line (web area_requests: one ask per person and pin,
// supabase/migrations/20261108230000_area_requests.sql:3-11, d7bd1305). This is the reference for the SQL of 9-S14.
import { istDayOf, type IsoTime, type IstDay } from "./time";

/** A look line (A1 kind not_served, stage look) or an area_requests ask. */
export type NextKitchenEvent = { pin: string | null; who: string; at: IsoTime; asked: boolean };
export type NextKitchenPinDay = { pin: string; day: IstDay; lookedNotAsked: number; askers: number };

const NEXT_KITCHEN_PIN = /^[0-9]{6}$/;

/** Sorted by pin, then day. An ask is also a look. */
export function nextKitchenPinDays(events: readonly NextKitchenEvent[]): NextKitchenPinDay[] {
  const people = new Map<string, { pin: string; at: IsoTime; asked: boolean }>();
  for (const e of events) {
    if (e.pin === null || !NEXT_KITCHEN_PIN.test(e.pin)) continue;
    const k = `${e.pin}|${e.who}`, p = people.get(k);
    if (!p) people.set(k, { pin: e.pin, at: e.at, asked: e.asked });
    else {
      if (Date.parse(e.at) > Date.parse(p.at)) p.at = e.at;
      p.asked ||= e.asked;
    }
  }
  const days = new Map<string, NextKitchenPinDay>();
  for (const p of people.values()) {
    const day = istDayOf(p.at), k = `${p.pin}|${day}`;
    const r = days.get(k) ?? { pin: p.pin, day, lookedNotAsked: 0, askers: 0 };
    if (p.asked) r.askers++;
    else r.lookedNotAsked++;
    days.set(k, r);
  }
  return [...days.values()].sort((a, b) => (a.pin === b.pin ? (a.day < b.day ? -1 : 1) : a.pin < b.pin ? -1 : 1));
}
