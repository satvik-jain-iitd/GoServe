// A2-S01: one list of reason codes for every way an order stops.
// Web: refused_at_door and the auto-cancel words, app/supabase/migrations/0024_pilot_numbers.sql:82 and
// supabase/migrations/20261201140000_order_watch.sql:80 (origin/main d7bd1305). The rider sheet shape: four rows, Other last.

export type StopActor = "customer" | "kitchen" | "admin" | "rider" | "system";
export type StopSide = "kitchen" | "customer" | "riders" | "unclear";
export type StopCode =
  | "ordered_by_mistake" | "too_slow" | "changed_mind"
  | "dish_finished" | "too_busy" | "closing" | "kitchen_problem"
  | "customer_asked" | "kitchen_cannot_cook" | "no_rider" | "not_a_real_order"
  | "refused_at_door" | "not_at_home" | "address_not_found"
  | "other" | "kitchen_no_answer" | "unknown" | "not_given";

export type StopReasonRow = { code: StopCode; label: string; side: StopSide; actors: readonly StopActor[] };

const row = (code: StopCode, label: string, side: StopSide, ...actors: StopActor[]): StopReasonRow =>
  Object.freeze({ code, label, side, actors: Object.freeze(actors) });

/** One row per code, in pick-list order. The last three are never in a pick list. */
export const STOP_REASONS: readonly StopReasonRow[] = Object.freeze([
  row("ordered_by_mistake", "Ordered by mistake", "customer", "customer"),
  row("too_slow", "It is taking too long", "unclear", "customer"),
  row("changed_mind", "Changed my mind", "customer", "customer"),
  row("dish_finished", "A dish is finished", "kitchen", "kitchen"),
  row("too_busy", "Too many orders now", "kitchen", "kitchen"),
  row("closing", "Closed or closing", "kitchen", "kitchen"),
  row("kitchen_problem", "Gas, power or staff problem", "kitchen", "kitchen"),
  row("customer_asked", "The customer asked", "customer", "admin"),
  row("kitchen_cannot_cook", "The kitchen cannot make it", "kitchen", "admin"),
  row("no_rider", "No rider to take it", "riders", "admin"),
  row("not_a_real_order", "Test or fake order", "unclear", "admin"),
  row("refused_at_door", "Customer refused the order", "customer", "rider"),
  row("not_at_home", "Nobody came to the door", "customer", "rider"),
  row("address_not_found", "Could not find the address", "unclear", "rider"),
  row("other", "Other", "unclear", "customer", "kitchen", "admin", "rider"),
  row("kitchen_no_answer", "The kitchen did not answer", "kitchen"),
  row("unknown", "Not known", "unclear"),
  row("not_given", "No reason given", "unclear"),
]);

const BY_CODE = new Map(STOP_REASONS.map((r) => [r.code as string, r]));

export function isStopCode(x: unknown): x is StopCode {
  return typeof x === "string" && BY_CODE.has(x);
}

/** The pick list of one actor, Other last. The system has none. */
export function stopReasonsFor(actor: StopActor): { code: StopCode; label: string }[] {
  return STOP_REASONS.filter((r) => r.actors.includes(actor)).map(({ code, label }) => ({ code, label }));
}

export function stopSideOf(code: StopCode): StopSide {
  return BY_CODE.get(code)?.side ?? "unclear";
}

/** True only when this actor may pick this code. */
export function stopCodeFits(code: string, actor: StopActor): boolean {
  return BY_CODE.get(code)?.actors.includes(actor) ?? false;
}
