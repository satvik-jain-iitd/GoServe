// A2-S06: the server's fixed cancel lines become codes. These are machine lines, so the look-up is exact (no lower-casing).
// Web origin/main d7bd1305: refused_at_door app/supabase/migrations/0024_pilot_numbers.sql:82; auto-cancel
// supabase/migrations/20261201140000_order_watch.sql:80; old words supabase/migrations/20261106110000_cancel_customer_first.sql:23;
// simulator app/supabase/migrations/0036_sim_orders.sql:79.
import type { StopCode } from "./stopReason";

export const STOP_FIXED_LINES: Readonly<Record<string, StopCode>> = Object.freeze({
  refused_at_door: "refused_at_door",
  "The kitchen did not answer in 30 minutes.": "kitchen_no_answer",
  "cancelled by customer": "not_given",
  "Item sold out": "dish_finished",
  "Kitchen busy": "too_busy",
});

/** The code of a fixed server line; null for typed words or nothing. */
export function fixedStopCode(words: string | null): StopCode | null {
  const w = words?.trim();
  return w && Object.hasOwn(STOP_FIXED_LINES, w) ? STOP_FIXED_LINES[w] : null;
}
