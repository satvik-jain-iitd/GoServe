// 4-S02: today's rider rule, copied in TypeScript. Free riders only; fewest trips, then nearest, then list place.
// Web origin/main d7bd1305: supabase/migrations/20261108200000_decide_rules.sql:22-33 (a rank on every rider, busy ones too, is followed);
// ops/n8n/order/code/decide_guard.js:15-19. Test case from ops/n8n/order/decide.test.js:17-31.
import type { Decision } from "./diary";
import type { RiderRuleParams } from "./rider.params";
import type { RiderEntry, RiderPicture } from "./riderPicture";

/** riderId is "none" when no rider is free. */
export type RiderChose = { riderId: string };

/** Free riders, best first. The sort is stable, so equal riders keep their list place. Null metres count as 0, as the database does. */
export function riderRuleOrder(seen: RiderPicture): RiderEntry[] {
  const byRank = seen.riders.length > 0 && seen.riders.every((x) => typeof x.rank === "number");
  return seen.riders
    .filter((x) => x.free)
    .sort(byRank ? (a, b) => (a.rank as number) - (b.rank as number) : (a, b) => a.tripsToday - b.tripsToday || (a.metres ?? 0) - (b.metres ?? 0));
}

export function riderRule(seen: RiderPicture, params: RiderRuleParams): Decision<RiderChose> {
  return { chose: { riderId: riderRuleOrder(seen)[0]?.id ?? "none" }, ruleVersion: params.version };
}
