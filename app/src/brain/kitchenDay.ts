// Epic 6 (6-S03): the kitchen day of a time. A kitchen open past midnight keeps its night in the day it opened.
// Same rule as dayOf in apps/kitchen/src/screens/KitchenScreen.tsx:73-78, but in India time (istDayOf), not the phone's zone.
import { istDayOf, type IsoTime, type IstDay } from "./time";

/** "HH:MM" or "HH:MM:SS", as kitchens.opens_at and closes_at come. */
export type KitchenHours = { opensAt: string | null; closesAt: string | null };

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;
const minutesOf = (t: string | null): number | null => {
  const m = t === null ? null : HHMM.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export function kitchenDayOf(at: IsoTime, hours: KitchenHours | null): IstDay {
  const opens = minutesOf(hours?.opensAt ?? null), closes = minutesOf(hours?.closesAt ?? null);
  if (opens === null || closes === null || closes >= opens) return istDayOf(at);
  return istDayOf(new Date(Date.parse(at) - closes * 60_000).toISOString());
}
