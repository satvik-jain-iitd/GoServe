// F4-S14: the confidence table. Does a sure adviser really get it right more often? Bands of one tenth.
import type { ConfidenceTableParams } from "./seat.params";
import type { LineScore } from "./scoreGuess";

export type ConfidenceRow = { band: string; answers: number; right: number; text: string };

const NO_CONFIDENCE = 10; // the row after the top band

/** Only judged label scores count (a boolean adviserRight). Choices that differ: nobody knows who was right. */
export function confidenceTableOf(scores: LineScore[], params: ConfidenceTableParams): ConfidenceRow[] {
  const bands = new Map<number, { answers: number; right: number }>();
  for (const s of scores) {
    if (s.result !== "judged" || typeof s.adviserRight !== "boolean") continue;
    const b = typeof s.confidence === "number" ? Math.max(0, Math.min(9, Math.floor(s.confidence * 10 + 1e-9))) : NO_CONFIDENCE;
    const row = bands.get(b) ?? { answers: 0, right: 0 };
    row.answers++;
    if (s.adviserRight) row.right++;
    bands.set(b, row);
  }
  return [...bands.entries()].sort(([a], [b]) => a - b).map(([b, { answers, right }]) => ({
    band: b === NO_CONFIDENCE ? "no confidence" : `${(b / 10).toFixed(1)} to ${((b + 1) / 10).toFixed(1)}`,
    answers,
    right,
    text: answers < params.minPerRow ? `${answers} answers, too few` : `${answers} answers, ${right} right, ${Math.round((right / answers) * 100)}%`,
  }));
}
