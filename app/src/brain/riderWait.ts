// 4-S04: the rider part of a pick's outcome, from the order's saved steps. Shelf wait, ride and on time are F2-S07's.
// Web origin/main d7bd1305: assign_rider writes order.assigned (app/supabase/migrations/0035_sim_riders_serve_all.sql:109-110);
// order.cancelled (0013_city_model.sql:89); the stage events (supabase/migrations/20261124100000_order_stage_minutes.sql:11-16).
import type { IsoTime } from "./time";

/** One saved step, as in order_events, for example { event: "order.assigned", at }. */
export type OrderStep = { event: string; at: IsoTime };
export type RiderWait = { riderWaitS: number | null; riderChanged: boolean; cancelledBeforePickup: boolean };

/** Null while the result is not known (no pick up and no cancel yet). A step with a bad time is left out. */
export function riderWait(steps: readonly OrderStep[]): RiderWait | null {
  const t = steps.map((s) => ({ event: s.event, ms: new Date(s.at).getTime() }))
    .filter((s) => !Number.isNaN(s.ms))
    .sort((a, b) => a.ms - b.ms);
  const first = (e: string) => t.find((s) => s.event === e)?.ms;
  const ready = first("order.ready");
  const picked = first("order.picked_up");
  const cancelled = first("order.cancelled");
  const assigned = t.filter((s) => s.event === "order.assigned");
  if (picked === undefined && cancelled === undefined) return null;
  return {
    riderWaitS: ready === undefined || !assigned.length ? null : Math.round((assigned[0].ms - ready) / 1000),
    riderChanged: assigned.length >= 2,
    cancelledBeforePickup: cancelled !== undefined && (picked === undefined || cancelled < picked),
  };
}
