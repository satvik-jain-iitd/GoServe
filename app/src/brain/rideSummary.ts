// F1-S09: a short summary of one ride, with no map point in it, so its lesson can stay after the pings are deleted.
import type { IsoTime } from "./time";

export type RidePing = { at: IsoTime; lat: number; lng: number };
export type RideSummary = { rideSec: number; pings: number; pathM: number | null; longestGapSec: number | null };

const EARTH_M = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;
/** Metres between two points on the earth (haversine). */
const metres = (a: RidePing, b: RidePing): number => {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_M * Math.asin(Math.sqrt(h));
};

/** Only pings from pick-up to delivery count. A path needs 2 pings or more. */
export function rideSummary(all: readonly RidePing[], pickedUpAt: IsoTime, deliveredAt: IsoTime): RideSummary {
  const from = Date.parse(pickedUpAt), to = Date.parse(deliveredAt);
  const p = all.filter((x) => Date.parse(x.at) >= from && Date.parse(x.at) <= to).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  let pathM = 0, gapMs = 0;
  for (let i = 1; i < p.length; i++) {
    pathM += metres(p[i - 1], p[i]);
    gapMs = Math.max(gapMs, Date.parse(p[i].at) - Date.parse(p[i - 1].at));
  }
  const two = p.length >= 2;
  return { rideSec: Math.round((to - from) / 1000), pings: p.length, pathM: two ? Math.round(pathM) : null, longestGapSec: two ? Math.round(gapMs / 1000) : null };
}
