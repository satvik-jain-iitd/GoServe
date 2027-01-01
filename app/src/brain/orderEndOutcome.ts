// F2-S08: how an order ended, for the promise and the kitchen pick.
// Late is "delivered after promised", as orders_late_coupon() on the web (origin/main d7bd1305,
// supabase/migrations/20261028030000_on_time_promise.sql); cancelled_by from 20261108120000_cancelled_by.sql.
import { diaryWholeMinutes, type DiaryOrderFacts } from "./diary";

export function orderEndOutcome(facts: DiaryOrderFacts): Record<string, unknown> | null {
  if (!facts.deliveredAt) {
    if (!facts.cancelledAt) return null;
    const out: Record<string, unknown> = { endedAs: "cancelled" };
    if (facts.cancelledBy) out.cancelledBy = facts.cancelledBy;
    out.afterMin = diaryWholeMinutes(facts.placedAt, facts.cancelledAt);
    return out;
  }
  const out: Record<string, unknown> = { endedAs: "delivered" };
  if (facts.promisedAt) out.promisedMin = diaryWholeMinutes(facts.placedAt, facts.promisedAt);
  out.tookMin = diaryWholeMinutes(facts.placedAt, facts.deliveredAt);
  if (facts.promisedAt) {
    out.late = Date.parse(facts.deliveredAt) > Date.parse(facts.promisedAt);
    out.lateByMin = out.late ? diaryWholeMinutes(facts.promisedAt, facts.deliveredAt) : 0;
  }
  return out;
}
