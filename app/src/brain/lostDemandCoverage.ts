// A1-S09: how many of the day's server refusals left a lost-demand line. F3 runs it each night.
// Only bill and place lines count (a refusal comes from the server at those stages). Raw lines, not merged.
import { LOST_DEMAND_KINDS, type LostDemandKind, type LostDemandLine } from "./lostDemand";
import { lostDemandKindOf } from "./lostDemandKind";

export type LostDemandCoverageKind = { kind: LostDemandKind; refusals: number; lines: number };
export type LostDemandCoverage = { score: number | null; kinds: LostDemandCoverageKind[]; missing: LostDemandKind[]; weak: LostDemandCoverageKind | null };

export function lostDemandCoverage(refusalCodes: readonly string[], lines: readonly LostDemandLine[]): LostDemandCoverage {
  const kinds = LOST_DEMAND_KINDS.map((kind): LostDemandCoverageKind => ({
    kind,
    refusals: refusalCodes.filter((c) => lostDemandKindOf(c) === kind).length,
    lines: lines.filter((l) => l.kind === kind && (l.stage === "bill" || l.stage === "place")).length,
  })).filter((k) => k.refusals > 0);
  const refusals = kinds.reduce((s, k) => s + k.refusals, 0);
  // Each kind counts at most its own refusals, so the score is never above 1.
  const score = refusals === 0 ? null : kinds.reduce((s, k) => s + Math.min(k.lines, k.refusals), 0) / refusals;
  const part = kinds.filter((k) => k.lines > 0 && k.lines < k.refusals);
  const weak = part.reduce<LostDemandCoverageKind | null>((w, k) => (w === null || k.lines / k.refusals < w.lines / w.refusals ? k : w), null);
  return { score, kinds, missing: kinds.filter((k) => k.lines === 0).map((k) => k.kind), weak };
}
