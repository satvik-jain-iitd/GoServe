// A4-S05: time spans cut at the India hour marks and summed per slot (online time, busy time).
import { minutesBetween, slotKeyOf, slotOf, type IsoTime, type SlotKey } from "./time";

/** A span of time of one rider (or one order). */
export type WhoSpan = { who: string; from: IsoTime; to: IsoTime };

/** Minutes per slot. Spans of one `who` that overlap are joined first. Keys only for slots with minutes. */
export function minutesBySlot(spans: readonly WhoSpan[]): Record<SlotKey, number> {
  const byWho = new Map<string, { from: number; to: number }[]>();
  for (const s of spans) {
    const from = Date.parse(s.from), to = Date.parse(s.to);
    if (to > from) (byWho.get(s.who) ?? byWho.set(s.who, []).get(s.who)!).push({ from, to });
  }
  const out: Record<SlotKey, number> = {};
  for (const list of byWho.values()) {
    list.sort((a, b) => a.from - b.from);
    const joined: { from: number; to: number }[] = [];
    for (const s of list) {
      const last = joined[joined.length - 1];
      if (last && s.from <= last.to) last.to = Math.max(last.to, s.to);
      else joined.push({ ...s });
    }
    for (const s of joined) {
      let t = new Date(s.from).toISOString();
      const end = new Date(s.to).toISOString();
      while (Date.parse(t) < s.to) {
        const key = slotKeyOf(t), slotEnd = slotOf(key).to;
        const stop = Date.parse(slotEnd) < s.to ? slotEnd : end;
        out[key] = (out[key] ?? 0) + minutesBetween(t, stop);
        t = stop;
      }
    }
  }
  return out;
}
