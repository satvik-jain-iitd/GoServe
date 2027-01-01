// 4-S05: guessed minutes a pick loses against the nearest free rider. A guess, from straight metres, not a road.
// Shipped numbers: RIDER_RULE_PARAMS (web eta_rules v2: 333.33 m a minute, detour 1.3,
// supabase/migrations/20261119150000_one_rider_speed.sql:11-12, d7bd1305).
import type { RiderPicture } from "./riderPicture";

export type RiderGuessParams = { speedMPerMin: number; detour: number };

/** missed is true when the pick is "none" while a rider was free. Unknown metres give null, never 0. */
export function riderMinutesLost(p: RiderPicture, riderId: string, params: RiderGuessParams): { minutes: number | null; missed: boolean } {
  const free = p.riders.filter((x) => x.free);
  if (riderId === "none") return free.length ? { minutes: null, missed: true } : { minutes: 0, missed: false };
  const pick = free.find((x) => x.id === riderId);
  const known = free.flatMap((x) => (x.metres === null ? [] : [x.metres]));
  if (!pick || pick.metres === null || known.length === 0) return { minutes: null, missed: false };
  const minutes = ((pick.metres - Math.min(...known)) * params.detour) / params.speedMPerMin;
  return { minutes: Math.round(minutes * 10) / 10, missed: false };
}
