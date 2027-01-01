// Epic 2 (2-S08): the trusted median as a watching adviser. It fits F4's Adviser<ReadyTimeSeen, ReadyTimeChose> by shape
// (no import: adviser.ts is F4's and not in this branch). It only watches; the fixed rule decides.
import { readyTimeAt, type ReadyTimeChose } from "./readyTimeFixed";
import type { ReadyTimeSeen } from "./readyTimeSeen";

/** The five numbers every AI node writes down before it is built. */
export const READY_MEDIAN_CARD: Readonly<{ expected_output_format: string; max_latency_ms: number; min_quality_score: string; cost_cap_per_call: string; deterministic_fallback: string }> = Object.freeze({
  expected_output_format: "readyMin: a number from 1 to 90",
  max_latency_ms: 50,
  min_quality_score: "average miss at least 15% under the fixed rule on 200 real orders, and not late more often",
  cost_cap_per_call: "0",
  deterministic_fallback: "the kitchen's fixed prep minutes",
});

/** The median's guess; null when the median is only the default (no view). */
export function readyTimeMedianGuess(seen: ReadyTimeSeen): ReadyTimeChose | null {
  if (seen.median.from === "default") return null;
  return { readyMin: seen.median.minutes, readyAt: readyTimeAt(seen.now, seen.median.minutes) };
}

export const readyTimeMedianAdviser: { name: string; version: string; advise(seen: ReadyTimeSeen): Promise<ReadyTimeChose | null> } = Object.freeze({
  name: "ready_median",
  version: "1",
  advise: async (seen: ReadyTimeSeen) => readyTimeMedianGuess(seen),
});
