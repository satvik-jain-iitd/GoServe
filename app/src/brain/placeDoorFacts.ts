// A3-S08: the door facts of one place: the door point, its source, the gap to the pin and the usual door minutes.
// Feature 3 reads these; it is not wired into the promise here. door_min is Arriving to Delivered
// (web order_stage_minutes_v1, 20261124100000_order_stage_minutes.sql:1-25, d7bd1305).
import { doorMetres, type DoorPoint } from "./doorFix";
import type { DoorPlace } from "./doorPlaces";
import { doorStop } from "./doorStop";
import type { DoorParams } from "./door.params";
import { median } from "./stats";
import { minutesBetween } from "./time";
import { trueDoor, type DoorStopAt } from "./trueDoor";

export type DoorFacts = {
  placeKey: string; customerKey: string; pin: DoorPoint; door: DoorPoint; source: "learned" | "pin";
  gapM: number | null; stops: number; doorMin: number | null; orders: number; newestOrderId: string; lastAt: string; ruleVersion: string;
};

export function placeDoorFacts(place: DoorPlace, params: DoorParams): DoorFacts {
  const stops: DoorStopAt[] = [];
  for (const row of place.rows) {
    const s = doorStop(row, params);
    if (s) stops.push({ lat: s.lat, lng: s.lng, at: row.deliveredAt });
  }
  const d = trueDoor(stops, params);
  const door = d ? { lat: d.lat, lng: d.lng } : place.pin;
  const minutes = place.rows.flatMap((r) => (r.arrivingAt ? [minutesBetween(r.arrivingAt, r.deliveredAt)] : [])).filter(Number.isFinite);
  const mid = minutes.length >= params.minStops ? median(minutes) : null;
  return {
    placeKey: place.key, customerKey: place.customerKey, pin: place.pin, door, source: d ? "learned" : "pin",
    gapM: d ? Math.round(doorMetres(place.pin, door)) : null, stops: d ? d.stops : stops.length,
    doorMin: mid === null ? null : Math.round(mid), orders: place.rows.length,
    newestOrderId: place.rows[0]?.orderId ?? "", lastAt: place.lastAt, ruleVersion: params.version,
  };
}
