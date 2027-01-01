// F1-S04: on and off spans of a rider, a kitchen or a dish, built from change lines.
import type { ChangeLine, ChangeThing, ChangeValue } from "./changeLine";
import { minutesBetween, type IsoTime } from "./time";

/** Which spans: the lines of this thing and field whose new value is `on` start a span; any other value ends it. */
export type SpanAsk = { thing: ChangeThing; id: string; field: string; on: ChangeValue; until: IsoTime };
/** A span; `open` is true when no line ended it, so it runs up to `until`. */
export type ChangeSpan = { from: IsoTime; to: IsoTime; minutes: number; open: boolean };

export function changeSpans(lines: readonly ChangeLine[], ask: SpanAsk): ChangeSpan[] {
  const mine = lines
    .filter((l) => l.thing === ask.thing && l.id === ask.id && l.field === ask.field)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const spans: ChangeSpan[] = [];
  let from: IsoTime | null = null;
  for (const l of mine) {
    if (l.new === ask.on) from ??= l.at;   // a second "on" in a row keeps the first start
    else if (from !== null) { spans.push({ from, to: l.at, minutes: minutesBetween(from, l.at), open: false }); from = null; }
  }
  if (from !== null) spans.push({ from, to: ask.until, minutes: minutesBetween(from, ask.until), open: true });
  return spans;
}
