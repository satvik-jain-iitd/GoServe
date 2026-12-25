// 3-S07: score a promise rule on delivered orders. Late means after the promise, not at it
// (web on_time_promise.sql:31, now() > promised_at, d7bd1305). No delivered order gives null, never 0.
import { mean, percentile } from "./stats";

export type PromiseScoreRow = { promisedMin: number; tookMin: number | null; status: string };
export type PromiseScore = { n: number; onTimeShare: number; meanEarlyMin: number; maxLateMin: number; p90LateMin: number };

const r2 = (x: number) => Math.round(x * 100) / 100;

export function promiseScore(rows: readonly PromiseScoreRow[]): PromiseScore | null {
  const kept = rows.filter((r): r is PromiseScoreRow & { tookMin: number } => r.status === "delivered" && typeof r.tookMin === "number");
  if (kept.length === 0) return null;
  const early = kept.map((r) => Math.max(0, r.promisedMin - r.tookMin));
  const late = kept.map((r) => Math.max(0, r.tookMin - r.promisedMin));
  return {
    n: kept.length,
    onTimeShare: r2(kept.filter((r) => r.tookMin <= r.promisedMin).length / kept.length),
    meanEarlyMin: r2(mean(early) as number),
    maxLateMin: r2(Math.max(...late)),
    p90LateMin: r2(percentile(late, 90) as number),
  };
}
