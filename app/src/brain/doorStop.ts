// A3-S04: where the rider stood at the door. The middle value of the fixes around the Delivered time.
// Idea borrowed: stay points (scikit-mobility), cut down to one window; JD Logistics (ICDE 2022): many pings, not one.
import { doorFixValid, type DoorRow } from "./doorFix";
import type { DoorParams } from "./door.params";
import { median } from "./stats";

export type DoorStop = { lat: number; lng: number; fixes: number };

/** No valid fix in the window, or an unreadable Delivered time: null. Never throws. */
export function doorStop(row: Pick<DoorRow, "fixes" | "deliveredAt">, params: DoorParams): DoorStop | null {
  const d = new Date(row.deliveredAt).getTime();
  if (!Number.isFinite(d)) return null;
  const from = d - params.windowBeforeS * 1000, to = d + params.windowAfterS * 1000;
  const kept = row.fixes.filter((f) => {
    if (!doorFixValid(f)) return false;
    const t = new Date(f.at).getTime();
    return t >= from && t <= to;
  });
  const lat = median(kept.map((f) => f.lat)), lng = median(kept.map((f) => f.lng));
  return lat === null || lng === null ? null : { lat, lng, fixes: kept.length };
}
