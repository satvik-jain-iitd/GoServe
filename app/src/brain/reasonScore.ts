// A2-S11: score a reason sorter on golden rows. Unknown is kept apart from wrong, because for reasons a blank is better
// than a wrong code. A throw or a null counts as unknown and the run goes on. Shares have two decimals.
import type { ReasonGoldenRow, ReasonScript } from "./golden/stopReason.golden";
import type { StopCode } from "./stopReason";

export type ReasonShare = { n: number; right: number; unknown: number; wrong: number };
export type ReasonScore = { all: ReasonShare; byScript: Record<ReasonScript, ReasonShare | null>; hard: ReasonShare | null; notHard: ReasonShare | null };

type Mark = "right" | "unknown" | "wrong";
const r2 = (x: number) => Math.round(x * 100) / 100;

function shareOf(marks: readonly Mark[]): ReasonShare | null {
  const n = marks.length;
  if (!n) return null;
  const of = (m: Mark) => r2(marks.filter((x) => x === m).length / n);
  return { n, right: of("right"), unknown: of("unknown"), wrong: of("wrong") };
}

export async function scoreReasonSorter(
  rows: readonly ReasonGoldenRow[],
  sort: (row: ReasonGoldenRow) => StopCode | null | Promise<StopCode | null>,
): Promise<ReasonScore | null> {
  if (!rows.length) return null;
  const marks: Mark[] = [];
  for (const row of rows) {
    let said: StopCode | null = null;
    try { said = await sort(row); } catch { said = null; }
    marks.push(said === row.code ? "right" : said === null || said === "unknown" ? "unknown" : "wrong");
  }
  const where = (keep: (r: ReasonGoldenRow) => boolean) => shareOf(marks.filter((_, i) => keep(rows[i])));
  return {
    all: shareOf(marks) as ReasonShare,
    byScript: { en: where((r) => r.script === "en"), "hi-Latn": where((r) => r.script === "hi-Latn"), "hi-Deva": where((r) => r.script === "hi-Deva") },
    hard: where((r) => r.hard),
    notHard: where((r) => !r.hard),
  };
}
