// 9-S06: the score of one candidate place: the sum of the unserved pins within reach.
// Served pins score 0: "served demand is removed" (the IIT Bombay paper of epic 9). A place is a candidate kitchen site, never a person.
import type { NextKitchenParams } from "./nextKitchen.params";
import { nextKitchenPinShow, type NextKitchenPin, type NextKitchenPinShow } from "./nextKitchenPins";
import { nextKitchenMetres, type NextKitchenPoint, type NextKitchenServed } from "./nextKitchenServed";

export type NextKitchenPlace = { id: string; name: string; lat: number; lng: number; rentPaise: number };
export type NextKitchenPinIn = { pin: NextKitchenPin; centre: NextKitchenPoint; served: NextKitchenServed; score: number };
export type NextKitchenPlacePin = { pin: string; metres: number; score: number; show: NextKitchenPinShow };
export type NextKitchenPlaceScore = { placeId: string; name: string; rentPaise: number; score: number; askers: number; lookedNotAsked: number; pins: NextKitchenPlacePin[] };

/** Pins are listed nearest first. Askers and looked-not-asked are summed over the counted pins, hidden ones too, for the band (9-S08). */
export function nextKitchenPlaceScore(place: NextKitchenPlace, pins: readonly NextKitchenPinIn[], p: NextKitchenParams): NextKitchenPlaceScore {
  const near = pins
    .filter((x) => x.served === "unserved")
    .map((x) => ({ x, m: nextKitchenMetres(place, x.centre) }))
    .filter(({ m }) => m <= p.reachM)
    .sort((a, b) => a.m - b.m);
  let score = 0, askers = 0, lookedNotAsked = 0;
  for (const { x } of near) {
    score += x.score;
    askers += x.pin.askers;
    lookedNotAsked += x.pin.lookedNotAsked;
  }
  return {
    placeId: place.id, name: place.name, rentPaise: place.rentPaise,
    score: Math.round(score * 100) / 100, askers, lookedNotAsked,
    pins: near.map(({ x, m }) => ({ pin: x.pin.pin, metres: Math.round(m), score: x.score, show: nextKitchenPinShow(x.pin) })),
  };
}
