// Keeps our keep list in step with the server's personal-data list (F6).
import { keepRuleOf } from "./keepList";
import type { KeepList } from "./keepRule";

// The web's PERSONAL-DATA LIST, copied by hand from GoServe web commit 0663e03d:
// supabase/migrations/20261108150000_purge_pii.sql (lines 3-7) and
// supabase/migrations/20261201190000_purge_money_note.sql (line 6).
// When the web list changes, copy the new list here with the new commit id. The failing test is the alarm.
export const SERVER_PERSONAL_V1: readonly string[] = Object.freeze([
  "orders.customer_name", "orders.customer_phone", "orders.address", "orders.drop_lat", "orders.drop_lng",
  "orders.instructions", "orders.pin_code", "orders.money_due_note",
  "customers", "addresses", "profiles", "feedback", "order_tracking", "push_outbox", "push_devices",
  "push_subscriptions", "coupons", "auth.users", "otp_codes",
]);

/** missing: server names with no rule. notOnServer: purge_list rules whose store the server does not name. */
export function keepCoverage(list: KeepList, serverNames: readonly string[]): { missing: string[]; notOnServer: string[] } {
  const missing = serverNames.filter((n) => keepRuleOf(list, n) === null);
  const onServer = (store: string) => serverNames.some((n) => n === store || n.startsWith(store + "."));
  const notOnServer = list.rules
    .filter((r) => r.personal && r.seenIn === "purge_list" && !onServer(r.store))
    .map((r) => r.store);
  return { missing, notOnServer };
}
