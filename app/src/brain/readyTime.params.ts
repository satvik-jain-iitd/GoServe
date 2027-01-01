// Epic 2 (2-S01): every number the ready-time guess uses, with a version. Type written by hand (architecture 2.5).

export type ReadyTimeParams = Readonly<{
  version: string;
  windowDays: number;
  minOrders: number;
  defaultPrepMin: number;
  minPrepMin: number;
  maxPrepMin: number;
  maxFixedMin: number;
  withinMin: number;
  lateMin: number;
  maxDroppedShare: number;
  gateMinOrders: number;
  gateGain: number;
}>;

export const READY_TIME_PARAMS: ReadyTimeParams = Object.freeze({
  version: "ready_median@1",
  windowDays: 14,      // web kitchen_prep_seconds: the last 14 days (app/supabase/migrations/0032_dispatch_batch.sql:54-72)
  minOrders: 30,       // web prep_min_orders (app/supabase/migrations/0032_dispatch_batch.sql:54-72)
  defaultPrepMin: 15,  // web prep_default_min (app/supabase/migrations/0032_dispatch_batch.sql:54-72)
  minPrepMin: 1,       // a Ready tap under 1 minute after Accept is a tap-through
  maxPrepMin: 90,      // a Ready tap over 90 minutes after Accept is a forgotten tap
  maxFixedMin: 180,    // the server allows kitchens.prep_minutes 0 to 180
  withinMin: 3,        // a guess this close counts as "inside"
  lateMin: 5,          // food this much after the guess counts as "late"
  maxDroppedShare: 0.2, // the gate fails when more Ready taps than this are dropped
  gateMinOrders: 200,  // the gate needs this many trusted orders
  gateGain: 0.15,      // the median must miss at least this much less than the fixed rule
});

export const READY_FIXED_PARAMS: Readonly<{ version: string }> = Object.freeze({ version: "ready_fixed@1" });

/** The one past-order shape every ready-time file reads. No personal field. */
export type ReadyTimeOrder = { orderId: string; acceptedAt: string; readyAt: string | null; cancelledAt: string | null; itemCount: number; lineCount: number };

/** The first problem with a params object, or null when it is fine. */
export function checkReadyTimeParams(p: ReadyTimeParams): string | null {
  if (!p.version) return "version is empty";
  if (!(p.minOrders >= 1)) return "minOrders must be 1 or more";
  return null;
}
