// F1-S20: median, mean and percentile, step 2 of the model ladder. An empty list gives null, never 0.
// The web median is percentile_cont(0.5) (MA/0032_dispatch_batch.sql:54-72, d7bd1305): the same straight-line rule.

const sorted = (xs: readonly number[]) => [...xs].sort((a, b) => a - b);   // a copy: the caller's list keeps its order

/** The value at p (0 to 100), straight-line between the two neighbours. */
export function percentile(xs: readonly number[], p: number): number | null {
  if (xs.length === 0) return null;
  const s = sorted(xs), rank = ((s.length - 1) * p) / 100, lo = Math.floor(rank), hi = Math.ceil(rank);
  return s[lo] + (s[hi] - s[lo]) * (rank - lo);
}
export const median = (xs: readonly number[]): number | null => percentile(xs, 50);
export const mean = (xs: readonly number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
