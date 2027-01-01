// F4-S13: how fast the adviser answered: the middle and the slow end, and how many were over the limit.
import type { DecisionLine } from "./diary";
import { median } from "./stats";

export type AdviserSpeed = { median: number | null; p95: number | null; over: number; of: number };

/** Every line with a shadow counts, whatever its status (a timeout counts at its ms). p95 is nearest rank. */
export function adviserSpeedOf(lines: DecisionLine[], limitMs: number): AdviserSpeed {
  const ms = lines.flatMap((l) => (l.shadow ? [l.shadow.ms] : [])).sort((a, b) => a - b);
  return {
    median: median(ms),
    p95: ms.length ? ms[Math.ceil(0.95 * ms.length) - 1] : null,
    over: ms.filter((m) => m > limitMs).length,
    of: ms.length,
  };
}
