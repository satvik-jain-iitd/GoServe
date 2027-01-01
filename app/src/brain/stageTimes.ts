// F1-S21: the step times of an order, from its events (native stepTimesOf, api-client liveOrders.ts:111-124).
// Unlike stepTimesOf it keeps order.arriving and calls the pick-up step pickedUp; the earliest event of a kind wins.
import type { StageTimes } from "./stageMinutes";
import type { IsoTime } from "./time";

const STEP: Readonly<Record<string, keyof StageTimes>> = Object.freeze({
  "order.placed": "placed", "order.accepted": "accepted", "order.ready": "ready",
  "order.picked_up": "pickedUp", "order.arriving": "arriving", "order.delivered": "delivered",
});

/** Only the 6 steps; any other event is left out. With no placed event, placed is missing too. */
export function stageTimesOf(events: readonly { event: string; at: IsoTime }[]): Partial<StageTimes> {
  const out: Partial<StageTimes> = {};
  for (const e of events) {
    const k = STEP[e.event];
    if (!k || Number.isNaN(Date.parse(e.at))) continue;
    const had = out[k];
    if (!had || Date.parse(e.at) < Date.parse(had)) out[k] = e.at;
  }
  return out;
}
