// F1-S03: what a fact was at a given time, read from change lines.
import type { ChangeLine, ChangeThing, ChangeValue } from "./changeLine";
import type { IsoTime } from "./time";

/** Which fact, when, and when the log began (before that nothing was written down). */
export type FactAsk = { thing: ChangeThing; id: string; field: string; at: IsoTime; logStart: IsoTime };

/** The value at `at`: the last change at or before it, else the first change's old value. Null before the log or with no line. */
export function factAt(lines: readonly ChangeLine[], ask: FactAsk): ChangeValue | null {
  const at = Date.parse(ask.at);
  if (!(at >= Date.parse(ask.logStart))) return null;
  const mine = lines
    .filter((l) => l.thing === ask.thing && l.id === ask.id && l.field === ask.field)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (mine.length === 0) return null;
  const last = mine.filter((l) => Date.parse(l.at) <= at).pop();
  return last ? last.new : mine[0].old;
}
