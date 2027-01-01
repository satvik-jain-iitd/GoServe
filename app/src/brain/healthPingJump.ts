// F3-S08: a jump between two pings that no bike can make is marked. Only counts and sizes are kept, never a place.
import { healthBaseOf, healthFinding, type HealthFinding, type HealthOrder } from "./health";
import type { HealthParams } from "./health.params";
import { healthRidePings } from "./healthPingGap";

const HEALTH_EARTH_M = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Metres between two points (haversine, the formula of shared-utils haversineDistanceKm; brain may not import it). */
export function healthMetres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * HEALTH_EARTH_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** One finding per ride: how many pairs went over speedMaxKmh, and the biggest one. Speed uses max(seconds, 1). */
export function healthPingJump(order: HealthOrder, params: HealthParams): HealthFinding[] {
  const pings = healthRidePings(order) ?? [];
  let jumps = 0, top: { metres: number; seconds: number; kmh: number } | null = null;
  for (let i = 1; i < pings.length; i++) {
    const metres = healthMetres(pings[i - 1], pings[i]);
    const seconds = Math.round((Date.parse(pings[i].at) - Date.parse(pings[i - 1].at)) / 1000);
    const kmh = (metres / Math.max(seconds, 1)) * 3.6;
    if (kmh <= params.speedMaxKmh) continue;
    jumps += 1;
    if (!top || kmh > top.kmh) top = { metres, seconds, kmh };
  }
  if (!top) return [];
  return [healthFinding("ping_jump", healthBaseOf(order, params), { metres: Math.round(top.metres), seconds: top.seconds, kmh: Math.round(top.kmh), jumps })];
}
