// A3-S05: the gap in metres between the customer's pin and where the rider stopped. Out: a distance and a word, no place.
import { doorMetres, type DoorPoint } from "./doorFix";
import type { DoorParams } from "./door.params";

export type PinGapVerdict = "ok" | "off" | "no_pin" | "no_stop";
export type PinGap = { metres: number | null; verdict: PinGapVerdict };

export function pinGap(pin: DoorPoint | null, stop: DoorPoint | null, params: DoorParams): PinGap {
  if (!pin) return { metres: null, verdict: "no_pin" };
  if (!stop) return { metres: null, verdict: "no_stop" };
  const metres = Math.round(doorMetres(pin, stop));
  return { metres, verdict: metres > params.wrongPinM ? "off" : "ok" };
}
