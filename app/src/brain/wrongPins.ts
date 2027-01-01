// A3-S09: the pins that look wrong, the most used first. A person checks each before any pin moves
// (Grab 2019: suspects ranked by order count, checked by hand).
import { doorMetres } from "./doorFix";
import type { DoorPlace } from "./doorPlaces";
import type { DoorParams } from "./door.params";
import { placeDoorFacts, type DoorFacts } from "./placeDoorFacts";

const wrongPinTime = (at: string) => new Date(at).getTime();

export function wrongPins(places: readonly DoorPlace[], params: DoorParams): DoorFacts[] {
  const facts = places.map((p) => placeDoorFacts(p, params));
  return facts
    .filter((f) => f.source === "learned" && f.gapM !== null && f.gapM > params.wrongPinM)
    // a newer place of the same customer with its pin at this door: the pin was already fixed
    .filter((f) => !facts.some((g) => g.customerKey === f.customerKey && wrongPinTime(g.lastAt) > wrongPinTime(f.lastAt) && doorMetres(g.pin, f.door) <= params.samePlaceM))
    .sort((a, b) => b.orders - a.orders || (b.gapM ?? 0) - (a.gapM ?? 0));
}
