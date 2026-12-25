// 1-S22: A1's lost rows become one small fact per slot, so the demand step knows if the slot was cut short.
import type { LostDemandParams } from "./lostDemand.params";
import { lostDemandGuess } from "./lostDemandGuess";
import type { LostDemandSlotRow } from "./lostDemandSlots";
import type { ForecastOf, SlotKey } from "./time";

export type ForecastCut = { cutShort: boolean; guess: number | null; lost: number };
export type ForecastCutInput = { kitchenId: string; slot: SlotKey; of: ForecastOf; sold: number; openMin: number; slotMin: number; rows: readonly LostDemandSlotRow[] };

/** openMin and slotMin come from lostDemandOpenMinutes (A1-S06), called by the caller. */
export function forecastCut(x: ForecastCutInput, p: LostDemandParams): ForecastCut {
  // ponytail: orders count only A1 rows with no dish, so one order with two sold-out dishes is not counted twice. If A1 never writes a no-dish row for a sold-out refusal, orders miss it; A1's architect owns that row.
  const dishId = x.of.startsWith("dish:") ? x.of.slice(5) : null;
  let lost = 0;
  for (const r of x.rows) if (r.kitchenId === x.kitchenId && r.slot === x.slot && r.dishId === dishId) lost += r.lost;
  const cutShort = x.openMin < x.slotMin;
  const guess = cutShort ? lostDemandGuess({ sold: x.sold, openMin: x.openMin, slotMin: x.slotMin, lost }, p) : null;
  return { cutShort, guess, lost };
}
