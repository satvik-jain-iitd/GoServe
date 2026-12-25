// 8-S09: the spoken answer to 'how much is left to cook'. The caller sums the cook plan's portions of the dish
// (5-S08 CookLine.portions) for planned, and passes the latest cooked count of epic 6; null when the dish has no plan line.
import type { IsoTime } from "./time";
import type { VoiceLine } from "./voiceLine";

export function voiceLeftToCookLine(dishName: string, planned: number | null, cooked: number, now: IsoTime): VoiceLine {
  const text = planned === null ? `${dishName} ka plan nahi hai`
    : planned - cooked > 0 ? `${dishName}: ${planned - cooked} plate baaki` : `${dishName}: plan poora`;
  return { kind: "answer", key: `answer:left_to_cook:${dishName}`, text, madeAt: now };
}
