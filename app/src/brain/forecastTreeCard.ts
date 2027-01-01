// 1-S18: the five numbers of the later tree model, written before it is built. It only watches until it wins.
import type { AdviserCard } from "./adviserCard";
import type { ForecastScore } from "./forecastScore";

export const FORECAST_TREE_CARD: Readonly<AdviserCard & { quality_rule: string }> = Object.freeze({
  adviser: "forecast_tree@0",
  expected_output_format: "{ mid, lo, hi } per kitchen and hour slot",
  max_latency_ms: 60000, // one nightly run
  min_quality_score: 0.9, // the tree's WAPE over the median's WAPE
  cost_cap_per_call: 0, // runs on our own box
  deterministic_fallback: "median_4wk@1",
  quality_rule: "tree WAPE divided by median_4wk@1 WAPE is 0.9 or less on the last 4 replayed weeks, and band share is not lower",
});

/** True only when the tree's miss is small enough next to the median's and its band share is not lower. Any missing number is false. */
export function forecastTreeWins(tree: ForecastScore, median: ForecastScore, card: { min_quality_score: number }): boolean {
  if (tree.wape === null || median.wape === null || tree.inBand === null || median.inBand === null) return false;
  if (!(median.wape > 0)) return false; // a perfect median cannot be beaten
  return tree.wape / median.wape <= card.min_quality_score && tree.inBand >= median.inBand;
}
