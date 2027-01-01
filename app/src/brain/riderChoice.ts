// 4-S16: read a rider-choice diary line as a rider choice, old (F2-S11) or new (a RiderPicture in seen).
// Web origin/main d7bd1305: decision_log state.riders { id, free, distance_m, trips_done }, distance_m 0 when missing
// (supabase/migrations/20261108200000_decide_rules.sql:23-27). An old 0 cannot tell "at the kitchen" from "no place", so it is null.
import type { DecisionLine } from "./diary";
import type { RiderRuleParams } from "./rider.params";
import { checkRiderPicture, type RiderEntry, type RiderPicture } from "./riderPicture";

export type RiderChoice = { picture: RiderPicture; pick: string; second: { riderId: string; adviser: string; version: string; ms: number } | null; shelfWaitS: number | null };

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const numOr = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? x : d);

function oldRider(x: unknown): RiderEntry | null {
  if (!isObj(x) || typeof x.id !== "string") return null;
  const m = numOr(x.distance_m, 0);
  return { id: x.id, free: x.free === true, metres: m === 0 ? null : m, tripsToday: numOr(x.trips_done, 0), pingAgeS: null, rank: null };
}

/** Never throws: a bad shape gives null. */
export function riderChoiceOfLine(line: DecisionLine, params: RiderRuleParams): RiderChoice | null {
  const riders = line.seen.riders;
  const pick = line.chose.riderId;
  if (!Array.isArray(riders) || riders.length === 0 || typeof pick !== "string") return null;
  let picture: RiderPicture;
  if (isObj(riders[0]) && "metres" in riders[0]) {
    const checked = checkRiderPicture(line.seen, params);
    if (!checked.ok) return null;
    picture = checked.picture;
  } else {
    const mapped = riders.map(oldRider);
    if (mapped.some((r) => r === null)) return null;
    picture = {
      now: line.at, orderId: line.orderId ?? "", kitchenId: line.kitchenId ?? "", readyAt: null, waitedS: null, why: "ready",
      mode: params.mode, bandM: params.bandM, freshPingS: params.freshPingS, ridersOnline: null, riders: mapped as RiderEntry[], old: true,
    };
  }
  const s = line.shadow;
  const second = s && typeof s.chose.riderId === "string" ? { riderId: s.chose.riderId, adviser: s.adviser, version: s.version, ms: s.ms } : null;
  const wait = line.outcome?.readyToPickupMin;
  return { picture, pick, second, shelfWaitS: typeof wait === "number" && Number.isFinite(wait) ? wait * 60 : null };
}
