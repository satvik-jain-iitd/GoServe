// A2-S02: the step an order was in when it stopped.
// Event names: web app/supabase/migrations/0003_order_functions.sql:69 (origin/main d7bd1305);
// the native STEP_OF in packages/api-client/src/liveOrders.ts reads picked_up as out_for_delivery.

export type StopStep = "placed" | "accepted" | "preparing" | "ready" | "out_for_delivery";
export type StopEvent = { event: string; actor: string | null; at: string };

const STEP_OF: Readonly<Record<string, StopStep>> = Object.freeze({
  "order.placed": "placed",
  "order.accepted": "accepted",
  "order.preparing": "preparing",
  "order.ready": "ready",
  "order.assigned": "ready",
  "order.picked_up": "out_for_delivery",
  "order.arriving": "out_for_delivery",
});

/** The last step before the first cancel. Null when there is no cancel. Other events (watch.*, customer.call) are ignored. */
export function stopStepOf(events: readonly StopEvent[]): StopStep | null {
  const sorted = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const cut = sorted.findIndex((x) => x.event === "order.cancelled");
  if (cut < 0) return null;
  let step: StopStep = "placed";
  for (const x of sorted.slice(0, cut)) step = STEP_OF[x.event] ?? step;
  return step;
}
