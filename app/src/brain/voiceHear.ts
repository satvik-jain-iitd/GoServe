// 8-S20: hear one clip through the speech seat. One call, no retry, the card's limit (architecture.md 5.2; F4-S02 shadowOf).
// Brain never holds audio: the clip is a handle. No real speech adviser is built here (8-S17 needs the owner's yes).
import type { Adviser, ShadowStatus } from "./adviser";
import { DIARY_GUARD_PARAMS } from "./diaryGuard.params";
import { SHADOW_PARAMS } from "./seat.params";
import { shadowOf } from "./shadow";
import type { VoiceParams } from "./voice.params";
import { VOICE_SPEECH_CARD } from "./voiceCard";
import { voiceCommandOf, type VoiceCommand } from "./voiceCommand";
import type { VoiceDish } from "./voiceDish";

/** A handle only; brain never holds audio. */
export type VoiceClip = { clipId: string; lang: string; ms: number };
export type VoiceHeard = { text: string; lang: string; confidence?: number };
export type VoiceHearing = { command: VoiceCommand | null; text: string | null; status: ShadowStatus; ms: number; tell: string | null; heardBy: string };

/** Never throws: any status but ok, or an unknown command, tells the cook to tap. */
export async function voiceHear(clip: VoiceClip, adviser: Adviser<VoiceClip, VoiceHeard>, menu: readonly VoiceDish[], params: VoiceParams, clock: () => number, sleep: (ms: number) => Promise<void>): Promise<VoiceHearing> {
  const slot = await shadowOf(clip, adviser, {
    maxMs: VOICE_SPEECH_CARD.max_latency_ms, minConfidence: SHADOW_PARAMS.minConfidence, clock, sleep,
    valid: (h) => typeof h.text === "string" && h.text.trim() !== "", personalKeys: DIARY_GUARD_PARAMS.refusedWords,
  });
  const heardBy = `${adviser.name}@${adviser.version}`, status = slot.chose.status;
  if (status !== "ok") return { command: null, text: null, status, ms: slot.ms, tell: params.tapText, heardBy };
  const text = slot.chose.text as string;
  const command = voiceCommandOf(text, menu, params);
  return { command, text, status, ms: slot.ms, tell: command.cmd === "unknown" ? params.tapText : null, heardBy };
}
