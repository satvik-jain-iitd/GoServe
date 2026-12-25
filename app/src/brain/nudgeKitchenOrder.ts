// 7-S28: order the kitchen list by when to start cooking: by (cook-from or placed time), then placed time.
// A due row's key is at or before now and a waiting row's cook-from is after now, so due rows come first with no extra step.
// A new list; the input is not changed. No web rule exists. The kitchen list uses it only in 7-S17, after the owner's frame pick.
import type { IsoTime } from "./time";

export type NudgeKitchenRow = { id: string; placedAt: IsoTime; cookFrom: IsoTime | null };

/** `now` is kept in the signature for the card's shape; the order needs no clock while every placed time is in the past. */
export function nudgeKitchenOrder(rows: NudgeKitchenRow[], now: IsoTime): NudgeKitchenRow[] {
  void now;
  const key = (r: NudgeKitchenRow) => Date.parse(r.cookFrom ?? r.placedAt);
  return [...rows].sort((a, b) => key(a) - key(b) || Date.parse(a.placedAt) - Date.parse(b.placedAt));
}
