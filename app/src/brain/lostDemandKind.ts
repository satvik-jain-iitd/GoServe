// A1-S02: sort a server refusal code into a lost-demand kind, or null when the customer can still order.
// Codes as the app sees them (packages/api-client/src/liveOrder.ts placeLine); web orders/index.ts:70 turns dish_sold_out into sold_out (d7bd1305).
import type { LostDemandKind } from "./lostDemand";

const LOST_DEMAND_CODE_KINDS: Readonly<Record<string, LostDemandKind>> = Object.freeze({
  sold_out: "sold_out",
  dish_sold_out: "sold_out",
  kitchen_closed: "kitchen_closed",
  not_served: "not_served",
  zone_closed: "too_busy",
  kill_switch: "paused",
  session_order_cap: "day_cap",
});

export function lostDemandKindOf(code: string): LostDemandKind | null {
  return Object.hasOwn(LOST_DEMAND_CODE_KINDS, code) ? LOST_DEMAND_CODE_KINDS[code] : null;
}
