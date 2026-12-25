// A2-S27: a stop a person checked (an owner fix or a person's pick) becomes a real golden row. Digits are taken out first.
import type { ReasonGoldenRow, ReasonScript } from "./golden/stopReason.golden";
import { scrubReasonWords } from "./reasonScrub";
import { reasonNormal } from "./reasonWords";
import type { StopLine } from "./stopLine";

// ponytail: a short word list, not a language model; the owner can change the script of a row by hand.
const HINGLISH: readonly string[] = ["hai", "nahi", "aaj", "ho", "gaya", "gayi", "bhaiya", "ji", "khatam", "band"];

export function reasonScriptOf(words: string): ReasonScript {
  if (/[ऀ-ॿ]/.test(words)) return "hi-Deva";
  return reasonNormal(words).split(" ").some((w) => HINGLISH.includes(w)) ? "hi-Latn" : "en";
}

/** Null when nobody checked the line, when it has no words, or when no person stopped it. */
export function goldenRowOfStop(line: StopLine): ReasonGoldenRow | null {
  if (line.source !== "owner" && line.source !== "picked") return null;
  if (!line.by || line.by === "system") return null;
  const words = line.words ? scrubReasonWords(line.words) : "";
  if (!words) return null;
  return { words, actor: line.by, code: line.code, script: reasonScriptOf(words), hard: false, madeUp: false };
}
