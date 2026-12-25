// 8-S07: match a spoken dish name to today's menu. Word likeness = 1 - edit distance / longer length,
// on folded spellings. A dish's score = the share of its words that were heard. A tie is no match.
import type { VoiceParams } from "./voice.params";

export type VoiceDish = { dishId: string; name: string };

/** Lower case; 'aa' to 'a', 'ee' to 'i', 'oo' to 'u'. */
export const voiceWordOf = (w: string): string => w.toLowerCase().replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u");

function voiceEditDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

const voiceWordsOf = (s: string): string[] => s.trim().split(/\s+/).filter(Boolean).map(voiceWordOf);
const voiceLikeness = (a: string, b: string): number => 1 - voiceEditDistance(a, b) / Math.max(a.length, b.length, 1);

export function voiceDishOf(heard: string, menu: readonly VoiceDish[], params: VoiceParams): VoiceDish | null {
  const words = voiceWordsOf(heard);
  let best: VoiceDish | null = null;
  let bestScore = -1;
  let tie = false;
  for (const dish of menu) {
    const dw = voiceWordsOf(dish.name);
    if (!dw.length) continue;
    const score = dw.filter((d) => words.some((w) => voiceLikeness(w, d) >= params.minWordSim)).length / dw.length;
    if (score > bestScore) { best = dish; bestScore = score; tie = false; }
    else if (score === bestScore) tie = true;
  }
  return best && !tie && bestScore >= params.minDishScore ? { dishId: best.dishId, name: best.name } : null;
}
