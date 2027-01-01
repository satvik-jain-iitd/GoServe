// A1-S08: a plain guess of demand for a slot cut short by a sold-out or a closed kitchen (Sachs and Minner 2014: when it ran out, then scale up).
import type { LostDemandParams } from "./lostDemand.params";

export type LostDemandGuessInput = { sold: number; openMin: number; slotMin: number; lost: number };

/** Null when the slot was open too few minutes to tell. */
export function lostDemandGuess(x: LostDemandGuessInput, p: LostDemandParams): number | null {
  // ponytail: a plain scale-up with a cap; feature 1 tests it on clean slots before anyone trusts it
  if (!(x.openMin >= p.minOpenMin)) return null;
  const raw = (x.sold * x.slotMin) / x.openMin;
  const capped = Math.min(raw, x.sold * p.maxScale);
  return Math.round(Math.max(capped, x.sold + x.lost));
}
