// 9-S12: golden v0 of the next-kitchen picker, 11 Dec 2026, made up: one city, no pilot data yet. Never change a row to fit a rule.
// Checked on paper: 0.01 degree of latitude is 1112 m, so every pin is 1.1 km or 2.2 km from its place, or more than 7 km.
// Pin scores (all rows today): looked-not-asked x 1 + askers x 3. Bands: people = askers + lookers / 3; per day = people x rate x 4 / 30.
import type { NextKitchenPickIn } from "../nextKitchenPick";

const DAY = "2026-12-11";
const day = (pin: string, lookedNotAsked: number, askers: number) => ({ pin, day: DAY, lookedNotAsked, askers });
const at = (lat: number, lng = 85.2) => ({ lat, lng });

export const NEXT_KITCHEN_GOLDEN: Readonly<{
  madeUp: true;
  input: NextKitchenPickIn;
  rank: readonly string[];
  bands: Readonly<Record<string, { lo: number; mid: number; hi: number }>>;
  servedVariant: { rank: readonly string[]; p1Score: number };
}> = Object.freeze({
  madeUp: true as const,
  input: {
    now: "2026-12-11T10:00:00+05:30",
    pinDays: [
      day("800001", 4, 2),  // score 10, 1.1 km from Kankarbagh
      day("800002", 2, 1),  // score 5, 1.1 km from Kankarbagh
      day("800003", 1, 1),  // score 4, 2.2 km from Kankarbagh, 2 people: hidden
      day("800004", 6, 3),  // score 15, 1.1 km from Danapur
      day("800005", 3, 0),  // score 3, 2.2 km from Danapur
      day("800006", 3, 1),  // score 6, 1.1 km from Rajendra Nagar
      day("800007", 9, 9),  // at the kitchen's own spot: served, adds 0
      day("800008", 5, 5),  // no centre: named, never guessed
    ],
    centres: {
      "800001": at(25.61), "800002": at(25.59), "800003": at(25.62), "800004": at(25.69),
      "800005": at(25.72), "800006": at(25.51), "800007": at(25.612, 85.1215),
    },
    kitchens: [{ id: "k1", pinCodes: [], lat: 25.612, lng: 85.1215, radiusM: 2500 }], // Boring Road
    places: [
      { id: "p1", name: "Kankarbagh", lat: 25.6, lng: 85.2, rentPaise: 3000000 },
      { id: "p2", name: "Danapur", lat: 25.7, lng: 85.2, rentPaise: 2500000 },
      { id: "p3", name: "Rajendra Nagar", lat: 25.5, lng: 85.2, rentPaise: 2000000 },
    ],
  },
  rank: ["p1", "p2", "p3"], // scores 19, 18, 6
  bands: {
    p1: { lo: 0.1, mid: 0.2, hi: 0.3 }, // people 4 + 7/3 = 6.33
    p2: { lo: 0.1, mid: 0.2, hi: 0.2 }, // people 3 + 9/3 = 6
    p3: { lo: 0, mid: 0.1, hi: 0.1 },   // people 1 + 3/3 = 2
  },
  servedVariant: { rank: ["p2", "p1", "p3"], p1Score: 9 }, // 800001 in the kitchen's list
});
