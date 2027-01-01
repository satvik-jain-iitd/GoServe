// A3-S07: learn the true door of a place from stops that agree. Median, never mean: a plain average
// lands in the street (Amazon Last Mile 2021); Grab (2019) used the middle distance too.
import { doorMetres, type DoorPoint } from "./doorFix";
import type { DoorParams } from "./door.params";
import { median } from "./stats";

/** A stop and its delivery time. */
export type DoorStopAt = DoorPoint & { at: string };
export type TrueDoor = { lat: number; lng: number; stops: number };

const trueDoorMid = (xs: readonly DoorPoint[]): DoorPoint | null => {
  const lat = median(xs.map((x) => x.lat)), lng = median(xs.map((x) => x.lng));
  return lat === null || lng === null ? null : { lat, lng };
};

/** The newest maxStops stops; those within agreeM of their middle; at least minStops of them, else null. */
export function trueDoor(stops: readonly DoorStopAt[], params: DoorParams): TrueDoor | null {
  const t = (s: DoorStopAt) => new Date(s.at).getTime();
  const recent = [...stops].sort((a, b) => t(b) - t(a) || 0).slice(0, params.maxStops);
  const m = trueDoorMid(recent);
  if (!m) return null;
  const kept = recent.filter((s) => doorMetres(s, m) <= params.agreeM);
  if (kept.length < params.minStops) return null;
  const door = trueDoorMid(kept) as DoorPoint;
  return { lat: door.lat, lng: door.lng, stops: kept.length };
}
