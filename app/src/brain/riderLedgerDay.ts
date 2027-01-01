// A4-S08: the day's one number: trips per rider in one hour online, over the hours with no hole.
import type { RiderLedger } from "./riderLedger";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Trips / rider hours over rows with no hole, rounded to 2 places; null with "cannot be counted" when nobody was online. */
export function riderLedgerDayNumber(ledger: Pick<RiderLedger, "rows" | "openSessions">): { value: number | null; notes: string[] } {
  const kept = ledger.rows.filter((r) => r.hole === null);
  const hours = kept.reduce((s, r) => s + r.onlineMin, 0) / 60;
  const trips = kept.reduce((s, r) => s + r.trips, 0);
  const holes = ledger.rows.length - kept.length;
  const notes = [
    ...(hours > 0 ? [] : ["cannot be counted"]),
    ...(holes > 0 ? [`${plural(holes, "slot")} left out`] : []),
    ...(ledger.openSessions > 0 ? [`${plural(ledger.openSessions, "session")} had no off time`] : []),
  ];
  return { value: hours > 0 ? Math.round((trips / hours) * 100) / 100 : null, notes };
}
