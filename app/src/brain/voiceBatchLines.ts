// 8-S04: the words for a batch to start, from the cook plan. A CookLine of 5-S08 fits VoiceBatchIn as it is;
// the local type keeps this file free of the cook plan.
import type { IsoTime } from "./time";
import type { VoiceLine } from "./voiceLine";
import type { VoiceParams } from "./voice.params";

export type VoiceBatchIn = { dishId: string; dishName: string; portions: number; startBy: IsoTime };

const VOICE_IST_SHIFT_MS = 330 * 60_000; // India time is a fixed shift (architecture 2.6)

/** The waves that start within batchAheadMin of now, in startBy order. */
export function voiceBatchLines(waves: readonly VoiceBatchIn[], now: IsoTime, params: VoiceParams): VoiceLine[] {
  const until = Date.parse(now) + params.batchAheadMin * 60_000;
  return waves
    .filter((w) => Date.parse(w.startBy) <= until)
    .sort((a, b) => Date.parse(a.startBy) - Date.parse(b.startBy))
    .map((w) => {
      const hm = new Date(Date.parse(w.startBy) + VOICE_IST_SHIFT_MS).toISOString().slice(11, 16);
      return { kind: "start_batch", key: `start_batch:${w.dishId}:${w.startBy}`, text: `${hm} tak ${w.dishName} ke ${w.portions} plate shuru karo`, madeAt: now };
    });
}
