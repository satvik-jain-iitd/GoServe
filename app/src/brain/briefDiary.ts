// F5-S07: what is missing, the kinds of decision that did not leave a full diary line (F2-S13 coverage).
// The words are drafts for the owner.
import { BRIEF_KIND_WORDS, type BriefLine } from "./brief";
import type { BriefParams } from "./brief.params";
import type { DiaryCoverageRow } from "./diaryCoverage";

export function briefDiaryLines(rows: DiaryCoverageRow[] | null, p: BriefParams): BriefLine[] {
  if (rows === null) return [{ text: "The decision diary is not recorded yet.", mark: "bad" }];
  const counted = rows.filter((r) => r.orders > 0);
  if (counted.length === 0) return [{ text: "No order to count.", mark: "none" }];
  const short = counted.filter((r) => r.full < r.orders)
    .map((r) => ({ r, share: r.full / r.orders }))
    .sort((a, b) => a.share - b.share || (a.r.kind < b.r.kind ? -1 : a.r.kind > b.r.kind ? 1 : 0));
  if (short.length === 0) return [{ text: "Every decision left a full line.", mark: "ok" }];
  return short.map(({ r, share }) => ({
    text: `${BRIEF_KIND_WORDS[r.kind]}: ${r.full} of ${r.orders} orders have a full line.`,
    mark: share < p.diaryBad ? "bad" : "ok",
  }));
}
