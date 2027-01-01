// A4-S02: riders needed for one slot: the slot's work in rider minutes, over the busy minutes one rider gives.
// No web rule exists; the shape is from the Grubhub paper (count the need per period, then cover it), epic A4 industry row 1.
import type { Decision } from "./diary";
import type { RosterParams } from "./roster.params";
import type { IsoTime, SlotKey } from "./time";

export type RosterBasis = "forecast" | "no forecast" | "closed";
export type RosterSeen = { now: IsoTime; slot: SlotKey; open: boolean; ordersExpected: number | null; tripMin: number };
export type RosterChose = { riders: number; basis: RosterBasis; workMin: number; perRiderMin: number };

export function ridersNeeded(seen: RosterSeen, params: RosterParams): Decision<RosterChose> {
  const perRiderMin = params.slotMinutes * params.targetBusyShare;
  const n = seen.ordersExpected;
  const known = typeof n === "number" && Number.isFinite(n) && n >= 0;
  const workMin = known ? n * (seen.tripMin + params.backMin) : 0;
  const chose: RosterChose = !seen.open
    ? { riders: 0, basis: "closed", workMin, perRiderMin }
    : !known
      ? { riders: params.floorRiders, basis: "no forecast", workMin, perRiderMin }
      : { riders: Math.max(params.floorRiders, Math.ceil(workMin / perRiderMin)), basis: "forecast", workMin, perRiderMin };
  return { chose, ruleVersion: params.version };
}
