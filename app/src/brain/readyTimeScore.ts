// Epic 2 (2-S10): the ready-time scorer. Raw numbers; the gate rounds when it writes. No rows is null, never 0.
import type { ReadyTimeParams } from "./readyTime.params";
import type { ReadyTimeResult } from "./readyTimeResult";
import { mean } from "./stats";

export type ReadyTimeScore = { n: number; dropped: number; maeMin: number | null; biasMin: number | null; withinShare: number | null; lateShare: number | null; trusted: boolean };

export function readyTimeScore(results: ReadyTimeResult[], params: ReadyTimeParams): ReadyTimeScore {
  const miss = results.filter((r) => r.usable && r.missMinutes !== null).map((r) => r.missMinutes as number);
  const n = miss.length, dropped = results.length - n;
  const share = (ok: (m: number) => boolean) => (n ? miss.filter(ok).length / n : null);
  return {
    n, dropped,
    maeMin: mean(miss.map(Math.abs)),
    biasMin: mean(miss),
    withinShare: share((m) => Math.abs(m) <= params.withinMin),
    lateShare: share((m) => m > params.lateMin),
    trusted: n > 0 && dropped / (n + dropped) <= params.maxDroppedShare,
  };
}
