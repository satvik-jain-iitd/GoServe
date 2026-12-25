// 9-S01: every number of the next-kitchen picker, in one versioned, frozen object (architecture.md 2.5).
// A change to a number is a new version, never a hidden edit.

export type NextKitchenParams = Readonly<{
  version: string;
  reachM: number;
  lookWeight: number;
  askWeight: number;
  lookBackDays: number;
  halfLifeDays: number;
  privacyFloor: number;
  rateLow: number;
  rateMid: number;
  rateHigh: number;
  ordersPerCustomer: number;
  firstDays: number;
  minPeopleToTrust: number;
  minAsksForRate: number;
  kitchenRadiusDefaultM: number;
  pilotBox: Readonly<{ south: number; north: number; west: number; east: number }>;
}>;

export const NEXT_KITCHEN_PARAMS: NextKitchenParams = Object.freeze({
  version: "next_kitchen@1",
  reachM: 2500, // the pilot kitchen's 2.5 km
  lookWeight: 1, // a look counts once
  askWeight: 3, // an ask ("tell me when you open") counts three looks
  lookBackDays: 60,
  halfLifeDays: 30,
  privacyFloor: 3, // never show a place with fewer people than this
  rateLow: 0.1, // ask-to-order guesses until we have our own rate (9-S09)
  rateMid: 0.2,
  rateHigh: 0.3,
  ordersPerCustomer: 4, // orders per customer in the first 30 days
  firstDays: 30,
  minPeopleToTrust: 10,
  minAsksForRate: 10,
  kitchenRadiusDefaultM: 3000, // web radius_m default, serviceability.sql:4
  pilotBox: Object.freeze({ south: 25.4, north: 25.8, west: 84.9, east: 85.4 }), // the pilot city
});

/** The reasons the numbers are wrong; empty means good. */
export function nextKitchenParamsCheck(p: NextKitchenParams): string[] {
  const why: string[] = [];
  if (!(p.askWeight > 0)) why.push("ask weight must be above 0");
  if (p.rateLow > p.rateHigh) why.push("rate low must not be above rate high");
  else if (p.rateMid < p.rateLow || p.rateMid > p.rateHigh) why.push("rate mid must be between low and high");
  if (!(p.privacyFloor >= 3)) why.push("privacy floor must be 3 or more");
  return why;
}
