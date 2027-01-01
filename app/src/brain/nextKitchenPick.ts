// 9-S22: the whole next-kitchen picker in one call. Only glue: no new maths here. Time comes in as `now`.
import type { NextKitchenParams } from "./nextKitchen.params";
import { nextKitchenBand, type NextKitchenBandChose } from "./nextKitchenBand";
import type { NextKitchenPinDay } from "./nextKitchenPinDays";
import { nextKitchenPinShow, nextKitchenPins, type NextKitchenPinShow } from "./nextKitchenPins";
import { nextKitchenPinScore } from "./nextKitchenPinScore";
import { nextKitchenPlaceScore, type NextKitchenPinIn, type NextKitchenPlace } from "./nextKitchenPlaceScore";
import { nextKitchenRank, type NextKitchenRanked } from "./nextKitchenRank";
import { nextKitchenServed, type NextKitchenKitchen, type NextKitchenPoint } from "./nextKitchenServed";
import type { IsoTime } from "./time";

export type NextKitchenPickIn = { now: IsoTime; pinDays: readonly NextKitchenPinDay[]; centres: Readonly<Record<string, NextKitchenPoint>>; kitchens: readonly NextKitchenKitchen[]; places: readonly NextKitchenPlace[] };
export type NextKitchenPicked = NextKitchenRanked & { band: { chose: NextKitchenBandChose; ruleVersion: string } };

/** A pin with no centre is left out of every score and named in noCentre, never guessed. */
export function nextKitchenPick(x: NextKitchenPickIn, p: NextKitchenParams): { ranked: NextKitchenPicked[]; pins: NextKitchenPinShow[]; noCentre: string[] } {
  const pins = nextKitchenPins(x.pinDays, p);
  const noCentre: string[] = [];
  const scored: NextKitchenPinIn[] = [];
  for (const pin of pins) {
    const centre = x.centres[pin.pin];
    if (!centre) { noCentre.push(pin.pin); continue; }
    scored.push({ pin, centre, served: nextKitchenServed(pin.pin, centre, x.kitchens, p), score: nextKitchenPinScore(x.pinDays.filter((d) => d.pin === pin.pin), x.now, p) });
  }
  const ranked = nextKitchenRank(x.places.map((pl) => nextKitchenPlaceScore(pl, scored, p)))
    .map((r) => ({ ...r, band: nextKitchenBand({ now: x.now, place: r.placeId, askers: r.askers, lookedNotAsked: r.lookedNotAsked }, p) }));
  return { ranked, pins: pins.map(nextKitchenPinShow), noCentre };
}
