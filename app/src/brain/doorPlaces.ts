// A3-S06: group one customer's door rows into places. An order has no address id, so a place is
// one customer plus pins within samePlaceM of the place's newest pin (orders.drop_lat/drop_lng is the pin).
import { doorMetres, type DoorPoint, type DoorRow } from "./doorFix";
import type { DoorParams } from "./door.params";

/** rows newest first; key = customerKey + ":" + the newest orderId; pin and lastAt are the newest row's. */
export type DoorPlace = { key: string; customerKey: string; pin: DoorPoint; lastAt: string; rows: DoorRow[] };

const doorPlaceTime = (r: DoorRow) => new Date(r.deliveredAt).getTime();

export function doorPlaces(rows: readonly DoorRow[], params: DoorParams): DoorPlace[] {
  const newest = rows.filter((r) => r.pin).sort((a, b) => doorPlaceTime(b) - doorPlaceTime(a) || 0);
  const places: DoorPlace[] = [];
  for (const row of newest) {
    const pin = row.pin as DoorPoint;
    const at = places.find((p) => p.customerKey === row.customerKey && doorMetres(p.pin, pin) <= params.samePlaceM);
    if (at) at.rows.push(row);
    else places.push({ key: `${row.customerKey}:${row.orderId}`, customerKey: row.customerKey, pin, lastAt: row.deliveredAt, rows: [row] });
  }
  return places;
}
