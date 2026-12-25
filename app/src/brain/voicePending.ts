// 8-S10: a spoken count waits for a yes. No count without a read-back and a tap (industry row 4; our gate of 0 wrong counts).
// The save itself is epic 6's: the count sheet of 6-S23 puts left into its WasteLine.
import type { IsoTime } from "./time";
import type { VoiceCommand } from "./voiceCommand";
import type { VoiceLine } from "./voiceLine";
import type { VoiceParams } from "./voice.params";

export type VoicePending = { dishId: string; dishName: string; left: number; heardAt: IsoTime; readBack: VoiceLine };
export type VoiceCountSave = { dishId: string; dishName: string; left: number; heardAt: IsoTime; confirmedAt: IsoTime };

/** The number is checked again here: a count never passes on trust. */
export function voicePendingOf(c: Extract<VoiceCommand, { cmd: "count" }>, at: IsoTime, params: VoiceParams): { ok: true; pending: VoicePending } | { ok: false; why: string } {
  if (!(Number.isInteger(c.left) && c.left >= 0)) return { ok: false, why: "count must be a whole number, 0 or more" };
  if (c.left > params.maxCount) return { ok: false, why: `count is over ${params.maxCount}` };
  const readBack: VoiceLine = { kind: "answer", key: `answer:count:${c.dishId}`, text: `${c.dishName} ${c.left} bacha. Sahi hai?`, madeAt: at };
  return { ok: true, pending: { dishId: c.dishId, dishName: c.dishName, left: c.left, heardAt: at, readBack } };
}

/** A yes tap inside confirmWaitSec makes the count for saving; a late or early tap gives null. */
export function voiceConfirmOf(p: VoicePending, tapAt: IsoTime, params: VoiceParams): VoiceCountSave | null {
  const waited = Date.parse(tapAt) - Date.parse(p.heardAt);
  if (!(waited >= 0 && waited <= params.confirmWaitSec * 1000)) return null;
  return { dishId: p.dishId, dishName: p.dishName, left: p.left, heardAt: p.heardAt, confirmedAt: tapAt };
}
