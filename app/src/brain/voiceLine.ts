// 8-S02: the shape of one spoken line and its check. Text only; the phone speaks it later (8-S16).
import type { IsoTime } from "./time";
import type { VoiceParams } from "./voice.params";

export type VoiceLineKind = "answer" | "cancelled" | "new_order" | "start_batch";
/** In urgency order: answer (the reply of 8-S09 and 8-S10), cancelled, new_order, start_batch. */
export const VOICE_LINE_KINDS: readonly VoiceLineKind[] = Object.freeze(["answer", "cancelled", "new_order", "start_batch"] as const);
/** key: the same fact gives the same key, for the repeat gap. */
export type VoiceLine = { kind: VoiceLineKind; key: string; text: string; madeAt: IsoTime; orderId?: string };

/** null when the line is good; else the first problem in plain words. */
export function voiceLineProblem(line: VoiceLine, params: VoiceParams): string | null {
  if (!VOICE_LINE_KINDS.includes(line.kind)) return "kind must be new_order, cancelled, start_batch or answer";
  if (!line.text.trim()) return "text is empty";
  if (line.text.length > params.maxLineChars) return `text is over ${params.maxLineChars} characters`;
  return null;
}
