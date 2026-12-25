// F2-S07: what happened after a rider choice. chose keeps the rule's pick; the rider who really delivered is only here.
// Late is "delivered after promised", as orders_late_coupon() on the web (origin/main d7bd1305,
// supabase/migrations/20261028030000_on_time_promise.sql).
import { diaryWholeMinutes, type DiaryOrderFacts } from "./diary";

export function riderChoiceOutcome(chose: Record<string, unknown>, facts: DiaryOrderFacts): Record<string, unknown> | null {
  if (!facts.deliveredAt) {
    if (!facts.cancelledAt) return null;
    return facts.cancelledBy ? { endedAs: "cancelled", cancelledBy: facts.cancelledBy } : { endedAs: "cancelled" };
  }
  const out: Record<string, unknown> = { endedAs: "delivered" };
  if (facts.readyAt && facts.pickedUpAt) out.readyToPickupMin = diaryWholeMinutes(facts.readyAt, facts.pickedUpAt);
  if (facts.pickedUpAt) out.pickupToDoorMin = diaryWholeMinutes(facts.pickedUpAt, facts.deliveredAt);
  if (facts.promisedAt) {
    out.late = Date.parse(facts.deliveredAt) > Date.parse(facts.promisedAt);
    out.lateByMin = out.late ? diaryWholeMinutes(facts.promisedAt, facts.deliveredAt) : 0;
  }
  if (facts.riderId) out.riderKept = facts.riderId === chose.riderId;
  return out;
}
