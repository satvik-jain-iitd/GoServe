// 8-S01: every number and word of the kitchen voice helper, in one versioned object (architecture.md 2.5).
// Text only: no sound is kept or made here. A change of any number or word is a new version (voice_helper@2).
import { PARAMS_VERSION, type Params } from "./params";

export type VoiceWords = Readonly<{ repeat: readonly string[]; next_batch: readonly string[]; left_to_cook: readonly string[]; count: readonly string[] }>;

export type VoiceParams = Params & Readonly<{
  language: string;
  repeatGapSec: number;
  maxAgeSec: number;
  confirmWaitSec: number;
  maxCount: number;
  maxLineChars: number;
  dishesSpoken: number;
  batchAheadMin: number;
  minWordSim: number;
  minDishScore: number;
  minRightShare: number;
  maxWrongCounts: number;
  words: VoiceWords;
  tapText: string;
}>;

export const VOICE_PARAMS: VoiceParams = Object.freeze({
  version: "voice_helper@1",
  language: "hi-IN",
  repeatGapSec: 60,
  maxAgeSec: 300,
  confirmWaitSec: 30,
  maxCount: 500,
  maxLineChars: 120,
  dishesSpoken: 3,
  batchAheadMin: 30,
  minWordSim: 0.75,
  minDishScore: 0.5,
  minRightShare: 0.9,
  maxWrongCounts: 0,
  words: Object.freeze({
    repeat: Object.freeze(["phir se", "dobara", "repeat", "again"]),
    next_batch: Object.freeze(["agla batch", "next batch"]),
    left_to_cook: Object.freeze(["kitna baaki", "kitna bacha hai banana", "how much left"]),
    count: Object.freeze(["bacha", "bache", "left"]),
  }),
  tapText: "Samajh nahi aaya, tap karo",
});

const VOICE_WHOLE = ["repeatGapSec", "maxAgeSec", "confirmWaitSec", "maxCount", "maxLineChars", "dishesSpoken", "batchAheadMin", "maxWrongCounts"] as const;
const VOICE_SHARES = ["minWordSim", "minDishScore", "minRightShare"] as const;

/** The first problem in plain words, null when good. */
export function checkVoiceParams(p: VoiceParams): string | null {
  if (!PARAMS_VERSION.test(p.version)) return "version must look like voice_helper@1";
  for (const k of VOICE_WHOLE) if (!(Number.isInteger(p[k]) && p[k] >= 0)) return `${k} must be 0 or more`;
  for (const k of VOICE_SHARES) if (!(p[k] >= 0 && p[k] <= 1)) return `${k} must be 0 to 1`;
  return null;
}
