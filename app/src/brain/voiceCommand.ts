// 8-S08: a transcript to one kitchen command, from a closed list checked by code (industry row 1, Picovoice).
// No order status ever changes by voice. Unknown when unsure. Text only: the words come in as text.
import { voiceDishOf, type VoiceDish } from "./voiceDish";
import { voiceNumberOf } from "./voiceNumber";
import type { VoiceParams } from "./voice.params";

export type VoiceCommand =
  | { cmd: "repeat" }
  | { cmd: "next_batch" }
  | { cmd: "left_to_cook"; dishId: string; dishName: string }
  | { cmd: "count"; dishId: string; dishName: string; left: number }
  | { cmd: "unknown" };
export type VoiceCommandName = VoiceCommand["cmd"];

const voiceClean = (s: string): string => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
/** Whole words, side by side: 'left' does not match 'leftover'. */
const voiceHas = (text: string, phrase: string): boolean => ` ${text} `.includes(` ${phrase} `);
const voiceWithout = (text: string, phrases: readonly string[]): string =>
  voiceClean(phrases.reduce((t, p) => ` ${t} `.split(` ${p} `).join(" "), text));

export function voiceCommandOf(text: string, menu: readonly VoiceDish[], params: VoiceParams): VoiceCommand {
  const t = voiceClean(text);
  const w = params.words;
  if (w.repeat.some((p) => voiceHas(t, p))) return { cmd: "repeat" };
  if (w.next_batch.some((p) => voiceHas(t, p))) return { cmd: "next_batch" };
  const numberWord = t.split(" ").find((x) => voiceNumberOf(x) !== null);
  if (numberWord !== undefined && w.count.some((p) => voiceHas(t, p))) {
    const dish = voiceDishOf(voiceWithout(t, [numberWord, ...w.count]), menu, params);
    if (dish) return { cmd: "count", dishId: dish.dishId, dishName: dish.name, left: voiceNumberOf(numberWord) as number };
  }
  const ltc = w.left_to_cook.filter((p) => voiceHas(t, p));
  if (ltc.length) {
    const dish = voiceDishOf(voiceWithout(t, ltc), menu, params);
    if (dish) return { cmd: "left_to_cook", dishId: dish.dishId, dishName: dish.name };
  }
  return { cmd: "unknown" };
}
