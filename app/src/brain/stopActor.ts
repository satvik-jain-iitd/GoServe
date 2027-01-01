// A2-S05: who stopped the order. The 30-minute auto-cancel writes cancelled_by 'admin' with the event actor 'system'
// (web supabase/migrations/20261201140000_order_watch.sql:2 and :80, origin/main d7bd1305), so the event actor wins.
import type { StopActor } from "./stopReason";

const PEOPLE: readonly string[] = ["customer", "kitchen", "admin", "rider"];
const person = (x: string | null): StopActor | null => (x && PEOPLE.includes(x) ? (x as StopActor) : null);

export function whoStopped(cancelledBy: string | null, cancelEventActor: string | null): StopActor | null {
  if (cancelEventActor === "system") return "system";
  return person(cancelledBy) ?? person(cancelEventActor);
}
