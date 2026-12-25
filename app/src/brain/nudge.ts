// 7-S05: the nudge choice, as one pure rule (architecture.md 2.7). No web rule exists for this.
// Checks in order: unknown, calm, not for now, the day limit, then the first later slot with room.
// A full kitchen still offers a later time, so the customer gets more than a refusal.
import type { Decision } from "./diary";
import type { NudgeParams } from "./nudge.params";
import type { NudgeRush } from "./nudgeRush";
import type { IsoTime } from "./time";

export type NudgeSlotRoom = { from: IsoTime; to: IsoTime; room: number };
export type NudgeSeen = { now: IsoTime; kitchenId: string; rush: NudgeRush; cartForNow: boolean; shownToday: number; slots: NudgeSlotRoom[] };
export type NudgeReason = "kitchen_full_now" | "calm" | "unknown" | "not_for_now" | "day_limit" | "no_room";
export type NudgeChose = { show: boolean; slotFrom: IsoTime | null; reason: NudgeReason };

export function nudge(seen: NudgeSeen, params: NudgeParams): Decision<NudgeChose> {
  const no = (reason: NudgeReason): Decision<NudgeChose> => ({ chose: { show: false, slotFrom: null, reason }, ruleVersion: params.version });
  if (seen.rush !== "calm" && seen.rush !== "rush" && seen.rush !== "full") return no("unknown"); // unknown, or a word we do not know
  if (seen.rush === "calm") return no("calm");
  if (!seen.cartForNow) return no("not_for_now");
  if (seen.shownToday >= params.maxPerDay) return no("day_limit");
  const slot = seen.slots.find((s) => s.room > 0);
  if (!slot) return no("no_room");
  return { chose: { show: true, slotFrom: slot.from, reason: "kitchen_full_now" }, ruleVersion: params.version };
}
