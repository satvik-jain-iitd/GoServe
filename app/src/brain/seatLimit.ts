// F4-S05: may we ask the adviser now? The daily cap first, then the pause after a run of failures.
// Web origin/main d7bd1305: app/supabase/migrations/0039_jev_daily_cap.sql:1-33 (the cap starts at 0; counted by the India day).
import type { Seat } from "./seat";
import type { SeatGuardParams } from "./seat.params";
import { minutesBetween } from "./time";

/** callsToday is counted by the India day by the caller. */
export type SeatUsage = { callsToday: number; failsInARow: number; lastFailAt?: string };

/** Time comes in as `at`; no clock is read. */
export function seatMayAsk(seat: Pick<Seat, "dailyCap">, usage: SeatUsage, at: string, params: SeatGuardParams): { ok: true } | { ok: false; why: "daily_cap" | "paused" } {
  if (usage.callsToday >= seat.dailyCap) return { ok: false, why: "daily_cap" };
  if (usage.failsInARow >= params.failStreak && usage.lastFailAt && minutesBetween(usage.lastFailAt, at) < params.pauseMin) return { ok: false, why: "paused" };
  return { ok: true };
}
