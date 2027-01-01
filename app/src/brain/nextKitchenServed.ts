// 9-S05: is a pin already served by a kitchen? A served pin adds nothing to a new place.
// Same rule as servesPlace in packages/api-client/src/live.ts (web lib/area.ts, story 1102):
// the kitchen lists the pin, or the pin centre is inside its radius (3000 m when not set).
// Points here are pin centres and kitchens, never a customer's place.
import type { NextKitchenParams } from "./nextKitchen.params";

export type NextKitchenPoint = { lat: number; lng: number };
export type NextKitchenKitchen = { id: string; pinCodes: readonly string[]; lat: number | null; lng: number | null; radiusM: number | null };
export type NextKitchenServed = "served" | "unserved" | "unknown";

// ponytail: a copy of metresApart (live.ts); brain imports no package. One brain geo file is a later clean-up.
const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Haversine metres, not rounded. */
export const nextKitchenMetres = (a: NextKitchenPoint, b: NextKitchenPoint): number =>
  2 * R * Math.asin(Math.sqrt(Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2));

export function nextKitchenServed(pin: string, centre: NextKitchenPoint | null, kitchens: readonly NextKitchenKitchen[], p: NextKitchenParams): NextKitchenServed {
  for (const k of kitchens) {
    if (k.pinCodes.includes(pin)) return "served";
    if (centre && k.lat !== null && k.lng !== null && nextKitchenMetres(centre, { lat: k.lat, lng: k.lng }) <= (k.radiusM ?? p.kitchenRadiusDefaultM)) return "served";
  }
  return centre ? "unserved" : "unknown";
}
