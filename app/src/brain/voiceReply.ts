// 8-S21: what the phone says back to a command. The repeat and next_batch keys carry the time,
// so the queue's repeat gap never blocks a cook who asks again. A count is read back by 8-S10, not here.
import type { IsoTime } from "./time";
import type { VoiceCommand } from "./voiceCommand";
import { voiceLeftToCookLine } from "./voiceLeftToCook";
import type { VoiceLine } from "./voiceLine";
import type { VoiceParams } from "./voice.params";

/** batches: the output of voiceBatchLines, in startBy order. Keys of planned and cooked are dish ids. */
export type VoiceReplyContext = { lastSaid: VoiceLine | null; batches: readonly VoiceLine[]; planned: Readonly<Record<string, number>>; cooked: Readonly<Record<string, number>> };

const VOICE_NO_BATCH = "Abhi koi batch nahi";

export function voiceReplyOf(c: VoiceCommand, ctx: VoiceReplyContext, now: IsoTime, params: VoiceParams): VoiceLine | null {
  switch (c.cmd) {
    case "repeat":
      return ctx.lastSaid ? { kind: "answer", key: `answer:repeat:${now}`, text: ctx.lastSaid.text, madeAt: now } : null;
    case "next_batch":
      return { kind: "answer", key: `answer:next_batch:${now}`, text: ctx.batches[0]?.text ?? VOICE_NO_BATCH, madeAt: now };
    case "left_to_cook":
      return voiceLeftToCookLine(c.dishName, Object.hasOwn(ctx.planned, c.dishId) ? ctx.planned[c.dishId] : null, ctx.cooked[c.dishId] ?? 0, now);
    case "unknown":
      return { kind: "answer", key: "answer:tap", text: params.tapText, madeAt: now };
    default:
      return null;
  }
}
