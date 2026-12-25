// A2-S04: what a stop lost. Food in the pan may still go to the next order, so preparing is a maybe.
import type { StopStep } from "./stopStep";

export type StopThali = "no" | "maybe" | "yes";
export type StopLoss = { thali: StopThali; trip: boolean };

const LOSS: Readonly<Record<StopStep, StopLoss>> = Object.freeze({
  placed: { thali: "no", trip: false },
  accepted: { thali: "no", trip: false },
  preparing: { thali: "maybe", trip: false },
  ready: { thali: "yes", trip: false },
  out_for_delivery: { thali: "yes", trip: true },
});

/** Null step gives null: nothing is guessed. */
export function stopLossOf(step: StopStep | null): StopLoss | null {
  return step ? { ...LOSS[step] } : null;
}
