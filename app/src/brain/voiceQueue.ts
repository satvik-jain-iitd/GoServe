// 8-S05: the speaking queue. Pure: the caller removes next and dropped from its own list.
import type { IsoTime } from "./time";
import { VOICE_LINE_KINDS, type VoiceLine } from "./voiceLine";
import type { VoiceParams } from "./voice.params";

export type VoiceSaid = { key: string; at: IsoTime };
export type VoiceNext = { next: VoiceLine | null; dropped: VoiceLine[] };

/** Old lines are dropped; a key said inside the repeat gap waits; then the most urgent kind, oldest first. */
export function voiceNext(waiting: readonly VoiceLine[], said: readonly VoiceSaid[], now: IsoTime, params: VoiceParams): VoiceNext {
  const t = Date.parse(now);
  const lastSaid = new Map<string, number>();
  for (const s of said) lastSaid.set(s.key, Math.max(lastSaid.get(s.key) ?? -Infinity, Date.parse(s.at)));
  const dropped = waiting.filter((l) => t - Date.parse(l.madeAt) > params.maxAgeSec * 1000);
  const ready = waiting
    .filter((l) => !dropped.includes(l) && !(t - (lastSaid.get(l.key) ?? -Infinity) < params.repeatGapSec * 1000))
    .sort((a, b) => VOICE_LINE_KINDS.indexOf(a.kind) - VOICE_LINE_KINDS.indexOf(b.kind) || Date.parse(a.madeAt) - Date.parse(b.madeAt));
  return { next: ready[0] ?? null, dropped };
}
