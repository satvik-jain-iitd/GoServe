// A5-S08: score one tag guess against the golden tags. Any guessed tag not wanted is wrong (a model that guesses too much is caught);
// no guess is unknown; the same set is right; a true subset is part right. Keys carry the row, so food 'other' is not rider 'other'.
export type TagScore = "right" | "part_right" | "unknown" | "wrong";
export type TagLists = { foodTags: readonly string[]; riderTags: readonly string[] };
export type TagScoreSum = { n: number; right: number; partRight: number; unknown: number; wrong: number; rightShare: number; wrongShare: number };

const keysOf = (l: TagLists) => new Set([...l.foodTags.map((t) => `food:${t}`), ...l.riderTags.map((t) => `rider:${t}`)]);

export function scoreTagGuess(want: TagLists, guess: TagLists): TagScore {
  const w = keysOf(want), g = keysOf(guess);
  if ([...g].some((k) => !w.has(k))) return "wrong";
  if (g.size === w.size) return "right";
  if (g.size === 0) return "unknown";
  return "part_right";
}

const share = (k: number, n: number) => Math.round((k / n) * 100) / 100;

/** Counts and shares (2 places); null for no rows. */
export function sumTagScores(scores: readonly TagScore[]): TagScoreSum | null {
  const n = scores.length;
  if (!n) return null;
  const count = (s: TagScore) => scores.filter((x) => x === s).length;
  const right = count("right"), wrong = count("wrong");
  return { n, right, partRight: count("part_right"), unknown: count("unknown"), wrong, rightShare: share(right, n), wrongShare: share(wrong, n) };
}
