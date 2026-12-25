// 1-S13: score guesses against what really came. WAPE and bias as plain sums (borrowed from Nixtla/utilsforecast losses).
export type ForecastPair = { mid: number | null; lo: number | null; hi: number | null; real: number | null };
export type ForecastScore = { n: number; dropped: number; wape: number | null; bias: number | null; inBand: number | null };

export function forecastScore(pairs: readonly ForecastPair[]): ForecastScore {
  const kept = pairs.filter((p): p is ForecastPair & { mid: number; real: number } => typeof p.mid === "number" && typeof p.real === "number");
  const n = kept.length;
  const sumReal = kept.reduce((s, p) => s + p.real, 0);
  const miss = kept.reduce((s, p) => s + Math.abs(p.mid - p.real), 0);
  const over = kept.reduce((s, p) => s + (p.mid - p.real), 0); // plus means the guess was too high
  const inside = kept.filter((p) => p.lo !== null && p.hi !== null && p.lo <= p.real && p.real <= p.hi).length;
  return {
    n,
    dropped: pairs.length - n,
    wape: sumReal ? miss / sumReal : null,
    bias: sumReal ? over / sumReal : null,
    inBand: n ? inside / n : null,
  };
}
