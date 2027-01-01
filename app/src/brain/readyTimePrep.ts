// Epic 2 (2-S04): can this Ready tap be trusted? A late or lazy tap must not teach the wrong lesson.
import type { ReadyTimeParams } from "./readyTime.params";
import { minutesBetween } from "./time";

export type ReadyTimeTrust = "no_ready" | "too_short" | "too_long" | "ready_before_accept";
export type ReadyTimePrep = { minutes: number | null; usable: boolean; why: ReadyTimeTrust | null };

/** The cook time from Accept to Ready, and whether it is fit to learn from. Minutes stay on a not-usable row. */
export function readyTimePrep(acceptedAt: string, readyAt: string | null, params: ReadyTimeParams): ReadyTimePrep {
  if (readyAt === null) return { minutes: null, usable: false, why: "no_ready" };
  const minutes = minutesBetween(acceptedAt, readyAt);
  const why: ReadyTimeTrust | null = Number.isNaN(minutes) ? "no_ready"
    : minutes < 0 ? "ready_before_accept"
    : minutes < params.minPrepMin ? "too_short"
    : minutes > params.maxPrepMin ? "too_long" : null;
  return { minutes: Number.isNaN(minutes) ? null : minutes, usable: why === null, why };
}
