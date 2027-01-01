// 4-S03: why no rider was free. The web saves no line then (supabase/migrations/20261124260000_dispatch_stack.sql:50-52, d7bd1305).
import type { RiderPicture } from "./riderPicture";

export type RiderNoneReason = { reason: "nobody_online" | "all_busy"; notLookedAt: number };

/** null when a listed rider is free. notLookedAt counts online riders the rule did not list. */
export function riderNoneReason(p: RiderPicture): RiderNoneReason | null {
  if (p.riders.some((x) => x.free)) return null;
  const online = p.ridersOnline ?? p.riders.length;
  if (online === 0) return { reason: "nobody_online", notLookedAt: 0 };
  return { reason: "all_busy", notLookedAt: Math.max(0, online - p.riders.length) };
}
