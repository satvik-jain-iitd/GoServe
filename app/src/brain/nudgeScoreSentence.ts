// 7-S18: the nudge score in one sentence, for the owner. These words are drafts for the owner.
// ponytail: "Busiest half hour" is fixed text while slotMinutes is 30; say the window from params if it ever changes.
import type { NudgeScore } from "./nudgeScore";

const times = (n: number) => `${n} ${n === 1 ? "time" : "times"}`;

export function nudgeScoreSentence(score: NudgeScore): string {
  const first = score.shown > 0
    ? `Offered a later slot ${times(score.shown)}; ${score.tookLater} took it.`
    : `Would have offered a later slot ${times(score.wouldNudge)}.`;
  const peak = score.peakShare == null ? "not recorded yet" : `${Math.round(score.peakShare * 100)}% of orders`;
  return `${first} Busiest half hour: ${peak}.`;
}
