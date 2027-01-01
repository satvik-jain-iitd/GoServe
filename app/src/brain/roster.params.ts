// A4-S01: every roster number, in one versioned object (architecture.md 2.5).
// The version form "roster@1" replaces the planner's "roster-v1", which fails PARAMS_VERSION.
import { PARAMS_VERSION, type Params } from "./params";

export type RosterParams = Params & Readonly<{
  slotMinutes: number; tripMin: number; backMin: number; targetBusyShare: number; floorRiders: number;
  minTrips: number; tripMinLo: number; tripMinHi: number; rightGap: number;
}>;

export const ROSTER_PARAMS: RosterParams = Object.freeze({
  version: "roster@1",
  slotMinutes: 60,       // one India clock hour (architecture.md 4.1)
  tripMin: 20,           // a trip
  backMin: 5,            // the way back
  targetBusyShare: 0.7,  // busy share
  floorRiders: 1,        // at least 1 rider
  minTrips: 20,          // at least 20 trips to measure
  tripMinLo: 5,          // a trip under this many minutes does not count
  tripMinHi: 120,        // nor one over this
  rightGap: 0.5,         // a gap under half a rider is "right"
});

/** The names of the bad fields; [] when all are fine. */
export function rosterParamsProblems(p: RosterParams): string[] {
  const bad: string[] = [];
  if (!PARAMS_VERSION.test(p.version)) bad.push("version");
  if (!(p.slotMinutes > 0)) bad.push("slotMinutes");
  if (!(p.tripMin > 0)) bad.push("tripMin");
  if (!(p.backMin >= 0)) bad.push("backMin");
  if (!(p.targetBusyShare > 0 && p.targetBusyShare <= 1)) bad.push("targetBusyShare");
  if (!(Number.isInteger(p.floorRiders) && p.floorRiders >= 0)) bad.push("floorRiders");
  if (!(p.minTrips >= 1)) bad.push("minTrips");
  if (!(p.tripMinLo > 0 && p.tripMinLo < p.tripMinHi)) bad.push("tripMinLo");
  if (!(p.rightGap > 0)) bad.push("rightGap");
  return bad;
}
