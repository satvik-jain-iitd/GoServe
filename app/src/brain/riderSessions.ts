// A4-S04: each rider's online on and off lines, paired into sessions (changeSpans does the pairing).
import type { ChangeLine } from "./changeLine";
import { changeSpans } from "./changeSpans";
import type { IsoTime } from "./time";

/** One stretch online; `open` is true when no off line ended it, so it runs to `until`. */
export type RiderSession = { riderId: string; from: IsoTime; to: IsoTime; minutes: number; open: boolean };

/** Lines in [from, until) only. `skipped` counts off lines with no on before them (and old value not true). */
export function riderSessionsOf(lines: readonly ChangeLine[], q: { from: IsoTime; until: IsoTime }): { sessions: RiderSession[]; skipped: number; open: number } {
  const from = Date.parse(q.from), until = Date.parse(q.until);
  const mine = lines
    .filter((l) => l.thing === "rider" && l.field === "online" && Date.parse(l.at) >= from && Date.parse(l.at) < until)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const ids = [...new Set(mine.map((l) => l.id))];
  const sessions = ids.flatMap((id) =>
    changeSpans(mine, { thing: "rider", id, field: "online", on: true, until: q.until }).map((s) => ({ riderId: id, ...s })));
  let skipped = 0;
  for (const id of ids) {
    let on = false;
    for (const l of mine) if (l.id === id) {
      if (l.new === true) on = true;
      else { if (!on && l.old !== true) skipped++; on = false; }
    }
  }
  return { sessions, skipped, open: sessions.filter((s) => s.open).length };
}
