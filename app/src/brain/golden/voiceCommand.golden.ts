// golden v0, 11 Dec 2026, made up, 8-S11.
// 60 kitchen commands, typed the way a cook talks (Hinglish). Written before the parser ran on them; never change a case to fit it.
// want is what the kitchen should get. A number we cannot read never becomes a count: the cook taps instead (gate of 0 wrong counts).
import type { VoiceCommand, VoiceCommandName } from "../voiceCommand";
import type { VoiceDish } from "../voiceDish";

export type VoiceGoldenGroup = VoiceCommandName | "noisy";
export type VoiceGoldenCase = { id: string; text: string; want: VoiceCommand; group: VoiceGoldenGroup; madeUp: true };

export const VOICE_GOLDEN_MENU: readonly VoiceDish[] = Object.freeze([
  { dishId: "d-dal", name: "Dal Tadka" },
  { dishId: "d-jeera", name: "Jeera Rice" },
  { dishId: "d-roti", name: "Roti" },
  { dishId: "d-ap", name: "Aloo Paratha" },
  { dishId: "d-ag", name: "Aloo Gobi" },
  { dishId: "d-pbm", name: "Paneer Butter Masala" },
]);

const name: Record<string, string> = Object.fromEntries(VOICE_GOLDEN_MENU.map((d) => [d.dishId, d.name]));
const REPEAT: VoiceCommand = { cmd: "repeat" };
const NEXT: VoiceCommand = { cmd: "next_batch" };
const UNKNOWN: VoiceCommand = { cmd: "unknown" };
const ltc = (dishId: string): VoiceCommand => ({ cmd: "left_to_cook", dishId, dishName: name[dishId] });
const cnt = (dishId: string, left: number): VoiceCommand => ({ cmd: "count", dishId, dishName: name[dishId], left });

const rows: [string, VoiceCommand, VoiceGoldenGroup][] = [
  ["phir se bolo", REPEAT, "repeat"],
  ["dobara batao", REPEAT, "repeat"],
  ["phir se", REPEAT, "repeat"],
  ["ek baar phir se bolo", REPEAT, "repeat"],
  ["repeat karo", REPEAT, "repeat"],
  ["say again", REPEAT, "repeat"],
  ["dobara bolo bhai", REPEAT, "repeat"],
  ["kya bola phir se", REPEAT, "repeat"],
  ["please repeat", REPEAT, "repeat"],
  ["Phir se bolo!", REPEAT, "repeat"],

  ["agla batch", NEXT, "next_batch"],
  ["agla batch kya hai", NEXT, "next_batch"],
  ["next batch", NEXT, "next_batch"],
  ["next batch kya hai", NEXT, "next_batch"],
  ["agla batch kaunsa hai", NEXT, "next_batch"],
  ["bhai agla batch batao", NEXT, "next_batch"],
  ["Agla batch?", NEXT, "next_batch"],
  ["next batch bolo", NEXT, "next_batch"],
  ["agla batch kab hai", NEXT, "next_batch"],
  ["what is the next batch", NEXT, "next_batch"],

  ["dal tadka kitna baaki", ltc("d-dal"), "left_to_cook"],
  ["roti kitna baaki", ltc("d-roti"), "left_to_cook"],
  ["jeera rice kitna baaki hai", ltc("d-jeera"), "left_to_cook"],
  ["paneer butter masala kitna baaki", ltc("d-pbm"), "left_to_cook"],
  ["aloo paratha kitna baaki", ltc("d-ap"), "left_to_cook"],
  ["aloo gobi kitna bacha hai banana", ltc("d-ag"), "left_to_cook"],
  ["how much left dal tadka", ltc("d-dal"), "left_to_cook"],
  ["roti how much left", ltc("d-roti"), "left_to_cook"],
  ["kitna baaki paneer butter masala", ltc("d-pbm"), "left_to_cook"],
  ["dal kitna baaki", ltc("d-dal"), "left_to_cook"],

  ["dal tadka paanch bacha", cnt("d-dal", 5), "count"],
  ["roti bees bache", cnt("d-roti", 20), "count"],
  ["jeera rice das left", cnt("d-jeera", 10), "count"],
  ["aloo gobi teen bacha", cnt("d-ag", 3), "count"],
  ["paneer butter masala do bache", cnt("d-pbm", 2), "count"],
  ["roti 12 bache", cnt("d-roti", 12), "count"],
  ["aloo paratha char bacha", cnt("d-ap", 4), "count"],
  ["dal tadka 0 left", cnt("d-dal", 0), "count"],
  ["jeera rice saat bache hain", cnt("d-jeera", 7), "count"],
  ["paneer butter masala ek bacha", cnt("d-pbm", 1), "count"],

  ["kal milte hain", UNKNOWN, "unknown"],
  ["gas band karo", UNKNOWN, "unknown"],
  ["order ready hai", UNKNOWN, "unknown"],
  ["chai pi lo", UNKNOWN, "unknown"],
  ["paanch bacha", UNKNOWN, "unknown"],
  ["kitna baaki", UNKNOWN, "unknown"],
  ["aloo bacha", UNKNOWN, "unknown"],
  ["mausam accha hai", UNKNOWN, "unknown"],
  ["biryani kitna baaki", UNKNOWN, "unknown"],
  ["hello hello", UNKNOWN, "unknown"],

  ["daal tarka paach bacha", UNKNOWN, "noisy"], // the number is misheard: tap, never guess a count
  ["agla bach", NEXT, "noisy"],
  ["aloo kitna baaki", UNKNOWN, "noisy"], // two aloo dishes: a tie
  ["phirse bolo", REPEAT, "noisy"],
  ["roti kitna baki", ltc("d-roti"), "noisy"],
  ["jira rice kitna baaki", ltc("d-jeera"), "noisy"],
  ["dal tadaka paanch bacha", cnt("d-dal", 5), "noisy"],
  ["panir butter masala kitna baaki", ltc("d-pbm"), "noisy"],
  ["roti bis bache", UNKNOWN, "noisy"], // the number is misheard
  ["next bach", NEXT, "noisy"],
];

export const VOICE_GOLDEN: readonly VoiceGoldenCase[] = Object.freeze(
  rows.map(([text, want, group], i) => ({ id: `vg${String(i + 1).padStart(2, "0")}`, text, want, group, madeUp: true as const })),
);
