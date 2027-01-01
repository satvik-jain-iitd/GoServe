// 8-S12: the command scorer and its gate. A voice command is not a DecisionKind, so this scorer is ours (not F4-S10).
// The gate: share right at or above minRightShare, and no more than maxWrongCounts wrong counts.
import type { VoiceCommand, VoiceCommandName } from "./voiceCommand";
import type { VoiceParams } from "./voice.params";

export type VoiceScoreRow = { want: VoiceCommand; got: VoiceCommand };
export type VoiceScore = {
  n: number;
  right: number;
  share: number | null;
  byCommand: Record<VoiceCommandName, { n: number; right: number; share: number | null }>;
  wrongCounts: number;
  pass: boolean;
  why: string[];
};

/** Same cmd, same dishId, same left. The dish name is not compared. */
export function voiceSameCommand(a: VoiceCommand, b: VoiceCommand): boolean {
  if (a.cmd !== b.cmd) return false;
  const dish = (c: VoiceCommand) => ("dishId" in c ? c.dishId : null);
  const left = (c: VoiceCommand) => ("left" in c ? c.left : null);
  return dish(a) === dish(b) && left(a) === left(b);
}

const voiceShare = (right: number, n: number): number | null => (n ? Math.round((right / n) * 1000) / 1000 : null);

export function voiceScore(rows: readonly VoiceScoreRow[], params: VoiceParams): VoiceScore {
  const names: VoiceCommandName[] = ["repeat", "next_batch", "left_to_cook", "count", "unknown"];
  const tally = Object.fromEntries(names.map((k) => [k, { n: 0, right: 0 }])) as Record<VoiceCommandName, { n: number; right: number }>;
  let right = 0;
  let wrongCounts = 0;
  for (const r of rows) {
    const ok = voiceSameCommand(r.want, r.got);
    tally[r.want.cmd].n += 1;
    if (ok) { right += 1; tally[r.want.cmd].right += 1; }
    if (!ok && r.got.cmd === "count") wrongCounts += 1;
  }
  const share = voiceShare(right, rows.length);
  const why: string[] = [];
  if (!rows.length) why.push("no cases");
  else if ((share as number) < params.minRightShare) why.push(`share right ${share} is under ${params.minRightShare}`);
  if (wrongCounts > params.maxWrongCounts) why.push("a count number was wrong");
  const byCommand = Object.fromEntries(names.map((k) => [k, { ...tally[k], share: voiceShare(tally[k].right, tally[k].n) }])) as VoiceScore["byCommand"];
  return { n: rows.length, right, share, byCommand, wrongCounts, pass: why.length === 0, why };
}
