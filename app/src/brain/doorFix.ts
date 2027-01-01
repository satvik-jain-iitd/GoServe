// A3-S15: the door row shape, the metres between two points, and the check of one GPS fix.
// A pin and a fix are personal places: they stay inside a function's input. Outputs carry ids and numbers only.

export type DoorPoint = { lat: number; lng: number };
export type DoorFix = { at: string; lat: number; lng: number };
/** One delivered order: the pin as it was, the rider's pings near the door, the Arriving and Delivered times. No rider id. */
export type DoorRow = { orderId: string; customerKey: string; pin: DoorPoint | null; fixes: DoorFix[]; arrivingAt: string | null; deliveredAt: string };

/** Same bounds as the web rider_ping check (MA/0024_pilot_numbers.sql:18, d7bd1305), plus a real time. */
export const doorFixValid = (f: DoorFix): boolean =>
  Number.isFinite(f.lat) && f.lat >= -90 && f.lat <= 90 &&
  Number.isFinite(f.lng) && f.lng >= -180 && f.lng <= 180 &&
  Number.isFinite(new Date(f.at).getTime());

const DOOR_EARTH_M = 6371008.8;
const doorRad = (d: number) => (d * Math.PI) / 180;
/** Metres between two points (haversine). A copy of metresApart in packages/api-client/src/live.ts:146-148; brain may not import a package. */
export const doorMetres = (a: DoorPoint, b: DoorPoint): number =>
  2 * DOOR_EARTH_M * Math.asin(Math.sqrt(Math.sin(doorRad(b.lat - a.lat) / 2) ** 2 + Math.cos(doorRad(a.lat)) * Math.cos(doorRad(b.lat)) * Math.sin(doorRad(b.lng - a.lng) / 2) ** 2));
