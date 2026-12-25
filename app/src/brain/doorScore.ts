// A3-S11: score the learned door against the pin. Hold out each place's newest stop, learn the door from
// the rest, and ask which is nearer to that next stop (the replay idea of architecture.md 5.4). Out: counts and metres only.
import { doorMetres } from "./doorFix";
import type { DoorPlace } from "./doorPlaces";
import { doorStop } from "./doorStop";
import type { DoorParams } from "./door.params";
import { median } from "./stats";
import { trueDoor, type DoorStopAt } from "./trueDoor";

export type DoorScore = { places: number; doorBetter: number; pinBetter: number; medianDoorM: number | null; medianPinM: number | null };

const doorScoreRound = (x: number | null) => (x === null ? null : Math.round(x));

export function scoreDoors(places: readonly DoorPlace[], params: DoorParams): DoorScore {
  const doorMs: number[] = [], pinMs: number[] = [];
  let doorBetter = 0, pinBetter = 0;
  for (const place of places) {
    const t = (s: DoorStopAt) => new Date(s.at).getTime();
    const stops = place.rows
      .flatMap((r): DoorStopAt[] => { const s = doorStop(r, params); return s ? [{ lat: s.lat, lng: s.lng, at: r.deliveredAt }] : []; })
      .sort((a, b) => t(b) - t(a) || 0);
    if (stops.length < params.minStops + 1) continue;
    const [held, ...rest] = stops;
    const door = trueDoor(rest, params);
    if (!door) continue;
    const doorM = doorMetres(door, held), pinM = doorMetres(place.pin, held);
    doorMs.push(doorM); pinMs.push(pinM);
    if (doorM < pinM) doorBetter++;
    else if (pinM < doorM) pinBetter++;
  }
  return { places: doorMs.length, doorBetter, pinBetter, medianDoorM: doorScoreRound(median(doorMs)), medianPinM: doorScoreRound(median(pinMs)) };
}
