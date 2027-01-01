// The notice items for one role, made from the keep list (F6).
// The words come from each rule's `notice` text. They are drafts: no screen shows them
// until the owner picks a frame and says yes (F6-S14, F6-S15).
import type { KeepList, KeepRule } from "./keepRule";
import { PURPOSES_V1, purposeOf, type PurposeId, type Purposes } from "./purposes";

export type NoticeItem = { what: string; why: string; howLong: string; purpose: PurposeId };

/** A keep time in plain words: "1 day", "30 days", "Until you delete your account". */
export function noticeHowLong(keepDays: KeepRule["keepDays"]): string {
  if (keepDays === "until_account_delete") return "Until you delete your account";
  if (keepDays === 1) return "1 day";
  return `${keepDays} days`;
}

export function noticeItems(
  list: KeepList, role: "customer" | "rider", purposes: Purposes = PURPOSES_V1,
): { version: string; items: NoticeItem[] } {
  const items: NoticeItem[] = [];
  for (const r of list.rules) {
    if (!r.notice || !r.personal || (r.whose !== role && r.whose !== "any")) continue;
    const p = purposeOf(r.purpose, purposes);
    if (!p) continue;
    items.push({ what: r.notice, why: p.name, howLong: noticeHowLong(r.keepDays), purpose: p.id });
  }
  return { version: "notice@" + list.version.split("@")[1], items };
}
