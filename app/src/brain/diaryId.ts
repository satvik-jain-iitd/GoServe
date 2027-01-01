// F2-S03: the id of a line is its kind, its subject and its time in UTC, so a retry makes the same id.
import { DIARY_ISO, type DecisionKind, type DiaryRefused } from "./diary";

export function diaryLineId(kind: DecisionKind, at: string, subject: { orderId?: string; kitchenId?: string }): string | DiaryRefused {
  if (!DIARY_ISO.test(at)) return { refused: "at_not_iso" };
  const who = subject.orderId || subject.kitchenId;
  if (!who) return { refused: "no_subject" };
  return `${kind}:${who}:${new Date(at).toISOString()}`;
}
