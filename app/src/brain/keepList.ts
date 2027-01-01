// The keep list: every store that holds a person's data, one rule each (F6).
// Version 1 copies what the web code does today (origin/main d7bd1305):
// delete_my_account (20261116110000), otp_purge_v2 (20261124200000, 24 hours),
// pilot_prune of rider_pings (0040, 30 days). K22 to K27 are new stores of the AI plan. Every rule waits for the lawyer (lawyer "open").
// A change is one edit here plus a version bump; the tests are the check.
import type { KeepList, KeepOnDelete, KeepRule, KeepSeenIn, KeepWhose } from "./keepRule";

const UNTIL_DELETE = "until_account_delete";

function today(
  id: string, store: string, whose: KeepWhose, purpose: string,
  keepDays: KeepRule["keepDays"], onAccountDelete: KeepOnDelete, seenIn: KeepSeenIn,
  what: string, extra: Partial<KeepRule> = {},
): KeepRule {
  return Object.freeze({
    id, store, what, whose, personal: true, purpose, keepDays, onAccountDelete,
    status: "today", lawyer: "open", seenIn, owner: "web", ...extra,
  } satisfies KeepRule);
}

// A store this AI plan adds: proposed, not on the server yet. owner = the epic that makes it.
function proposed(
  id: string, store: string, owner: string, whose: KeepWhose, purpose: string,
  keepDays: KeepRule["keepDays"], onAccountDelete: KeepOnDelete, what: string, extra: Partial<KeepRule> = {},
): KeepRule {
  return Object.freeze({
    id, store, what, whose, personal: true, purpose, keepDays, onAccountDelete,
    status: "proposed", lawyer: "open", seenIn: "new_in_plan", owner, ...extra,
  } satisfies KeepRule);
}

export const KEEP_LIST_V1: KeepList = Object.freeze({
  version: "keep_list@1.0.0",
  rules: Object.freeze<KeepRule[]>([
    today("K01", "orders", "customer", "P1", UNTIL_DELETE, "delete", "purge_list",
      "Orders with the name, phone, address, drop point, notes and pin code. delete_my_account deletes the order; the older purge_deleted_accounts_v2 takes the name off instead.", {
        columns: Object.freeze(["customer_name", "customer_phone", "address", "drop_lat", "drop_lng", "instructions", "pin_code", "money_due_note"]),
        notice: "Your orders: dishes, total, address, pin code, name and phone.",
      }),
    today("K02", "order_events", "customer", "P1", UNTIL_DELETE, "delete", "outside_purge", "The steps of each order."),
    today("K03", "rider_pings", "rider", "P3", 30, "delete", "outside_purge", "The rider's places while online.", {
      notice: "Your live place, sent every 10 seconds while you are online. The history is deleted after 30 days.",
    }),
    today("K04", "otp_codes", "customer", "P1", 1, "delete", "purge_list", "Login codes."),
    today("K05", "decision_log", "customer", "P2", UNTIL_DELETE, "delete", "outside_purge", "Lines that say why the app chose a step of an order."),
    today("K06", "feedback", "customer", "P6", UNTIL_DELETE, "delete", "purge_list", "Feedback and notes a person sends.", {
      notice: "Feedback and notes you send.",
    }),
    today("K07", "addresses", "customer", "P2", UNTIL_DELETE, "delete", "purge_list", "Saved addresses and pin codes.", {
      notice: "Your saved addresses and pin code.",
    }),
    today("K08", "customers", "customer", "P1", UNTIL_DELETE, "delete", "purge_list", "The customer's own row."),
    today("K09", "profiles", "customer", "P1", UNTIL_DELETE, "delete", "purge_list", "The profile of a login."),
    today("K10", "order_tracking", "customer", "P2", UNTIL_DELETE, "delete", "purge_list", "The tracking link of an order."),
    today("K11", "push_devices", "customer", "P5", UNTIL_DELETE, "delete", "purge_list", "The address of a phone for alerts.", {
      notice: "The address of your phone, only if you allow alerts.",
    }),
    today("K12", "push_subscriptions", "customer", "P5", UNTIL_DELETE, "delete", "purge_list", "Web alert sign-ups."),
    today("K13", "push_outbox", "customer", "P5", UNTIL_DELETE, "delete", "purge_list", "Alerts waiting to be sent."),
    today("K14", "coupons", "customer", "P1", UNTIL_DELETE, "delete", "purge_list", "Coupons given to a person."),
    today("K15", "order_ratings", "customer", "P6", UNTIL_DELETE, "delete", "outside_purge", "Stars given to an order. They go with the order (on delete cascade).", {
      notice: "Stars you give an order.",
    }),
    today("K16", "area_requests", "customer", "P5", UNTIL_DELETE, "delete", "outside_purge", "Asks to serve a new area. delete_my_leftovers deletes them."),
    // RN-1: P2, not P3. The rider's name, phone and latest place are how an order gets delivered; P3 is the live place history (K-place).
    today("K17", "riders", "rider", "P2", UNTIL_DELETE, "keep", "outside_purge", "The rider's name, phone and latest place. No rider delete path today (Q5).", {
      columns: Object.freeze(["name", "phone", "lat", "lng"]),
      notice: "Your name and phone, and your latest place.",
    }),
    today("K18", "auth.users", "customer", "P1", UNTIL_DELETE, "delete", "purge_list", "The login itself."),
    today("K19", "session_links", "customer", "P1", UNTIL_DELETE, "delete", "outside_purge", "Links between a phone's session and a login."),
    today("K20", "open_alerts", "customer", "P5", UNTIL_DELETE, "delete", "outside_purge", "Alerts not yet seen."),
    today("K21", "google_drive_feedback", "customer", "P6", UNTIL_DELETE, "keep", "outside_purge", "Feedback pictures and reports outside the database (Google Drive). Deleted by hand on request."),
    proposed("K22", "decision_lines", "F2", "customer", "P4", UNTIL_DELETE, "delete", "Decision lines of the AI plan, like decision_log today."),
    proposed("K23", "state_changes", "F1", "rider", "P4", 365, "keep", "Each change of an order's or a rider's state, with its time."),
    proposed("K24", "shown_times", "F1", "customer", "P4", UNTIL_DELETE, "delete", "The times shown to a customer. They go with the order (on delete cascade)."),
    proposed("K25", "ride_summaries", "F1-S17", "rider", "P4", 365, "keep", "One summary per ride, with no position in it.", { personal: false }),
    proposed("K26", "data_health_findings", "F3", "none", "P4", 90, "delete", "Findings of the data health checks.", { personal: false }),
    proposed("K27", "consent_lines", "F6", "any", "P1", UNTIL_DELETE, "delete", "Each yes or no a person gives to a purpose."),
    proposed("K28", "order_photos", "12", "customer", "P1", 30, "delete", "Photos of a packed bag, taken by choice (no photo by default). Deleted after 30 days (owner, 11 Dec 2026)."),
    proposed("K29", "order_rating_tags", "A5", "customer", "P6", UNTIL_DELETE, "delete", "Tags a customer picks with the stars. Kept like the stars, until the account is deleted (owner, 11 Dec 2026)."),
  ]),
});

/** name is "store" or "store.column". "auth.users" is one store. First match wins. */
export function keepRuleOf(list: KeepList, name: string): KeepRule | null {
  const dot = name.indexOf(".");
  const split = dot > 0 && name.slice(0, dot) !== "auth";
  const store = split ? name.slice(0, dot) : name;
  const column = split ? name.slice(dot + 1) : null;
  return list.rules.find((r) =>
    r.store === store && (column === null || !r.columns || r.columns.includes(column)),
  ) ?? null;
}
