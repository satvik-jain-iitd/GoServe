// F5-S09: put the morning page together, worst line first, each part cut to a few lines.
// The words are drafts for the owner.
import { BRIEF_MARKS, emptyBrief, type Brief, type BriefLine } from "./brief";
import type { BriefParams } from "./brief.params";
import { briefTitleOf } from "./briefDay";
import type { IstDay } from "./time";

export function briefOf(
  day: IstDay,
  parts: { cameIn: BriefLine[]; missing: BriefLine[]; models: BriefLine[] },
  extraCameIn: readonly string[],
  p: BriefParams,
): Brief {
  const b = emptyBrief(day, p.version, briefTitleOf(day));
  const extra: BriefLine[] = extraCameIn.filter((t) => t.trim() !== "").map((text) => ({ text, mark: "none" }));
  const all = [[...extra, ...parts.cameIn], parts.missing, parts.models];
  let need = 0;
  b.parts.forEach((part, i) => {
    const lines = [...all[i]].sort((x, y) => BRIEF_MARKS.indexOf(x.mark) - BRIEF_MARKS.indexOf(y.mark));
    need += lines.filter((l) => l.mark === "bad" || l.mark === "watch").length;
    const hidden = lines.length - p.maxLinesPerPart;
    part.lines = hidden > 0
      ? [...lines.slice(0, p.maxLinesPerPart), { text: `${hidden} more ${hidden === 1 ? "line" : "lines"}.`, mark: "none" }]
      : lines;
  });
  b.top = need === 0 ? "Nothing needs you today." : need === 1 ? "1 thing needs you today." : `${need} things need you today.`;
  return b;
}
