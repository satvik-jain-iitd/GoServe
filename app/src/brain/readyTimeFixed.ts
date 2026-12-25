// Epic 2 (2-S07): today's rule as a pure function. The kitchen's fixed minutes (kitchens.prep_minutes,
// supabase/migrations/20261027150000_serviceability.sql:5) added to the Accept time. The web saves no ready guess today.
import type { ReadyTimeSeen } from "./readyTimeSeen";

/** `chose` on the diary line. F2-S09, F2's morning text and F4's judge read `readyMin` by this name. */
export type ReadyTimeChose = { readyMin: number; readyAt: string };

/** The minutes after `now`, as an ISO time. Shared with the median adviser. */
export const readyTimeAt = (now: string, readyMin: number): string => new Date(Date.parse(now) + readyMin * 60_000).toISOString();

// The answer is F2's Decision<ReadyTimeChose> ({ chose, ruleVersion }), written inline: F2's diary.ts is not in this branch.
export function readyTimeFixed(seen: ReadyTimeSeen, params: Readonly<{ version: string }>): { chose: ReadyTimeChose; ruleVersion: string } {
  return { chose: { readyMin: seen.fixedPrepMin, readyAt: readyTimeAt(seen.now, seen.fixedPrepMin) }, ruleVersion: params.version };
}
