// 7-S19: replay a day of checkouts through the nudge rule. Each nudge is counted as taken (the worst case for a slot).
// Same input, same answer; time comes only from the checkouts (as epic 2's readyTimeReplay). Made-up days only.
import { nudge } from "./nudge";
import type { NudgeParams } from "./nudge.params";
import { nudgeRush, type NudgeZone } from "./nudgeRush";
import { nudgeSlotLoad } from "./nudgeSlotLoad";
import { nudgeIstMinute, nudgeSlots, type NudgeHours } from "./nudgeSlots";
import type { IsoTime, IstDay } from "./time";

export type NudgeReplayDay = { kitchenId: string; day: IstDay; hours: NudgeHours; forecastByHour: Record<number, number>; zones: NudgeZone[]; checkouts: { at: IsoTime; who: string }[]; madeUp: true };
export type NudgeReplay = { nudges: number; picks: { at: IsoTime; who: string; slotFrom: IsoTime }[]; reasons: Record<string, number>; maxExpected: number };

export function nudgeReplay(day: NudgeReplayDay, params: NudgeParams): NudgeReplay {
  const booked: Record<IsoTime, number> = {};
  const picks: NudgeReplay["picks"] = [];
  const reasons: Record<string, number> = {};
  let maxExpected = 0;
  const forecastOf = (from: IsoTime) => day.forecastByHour[Math.floor(nudgeIstMinute(from) / 60)] ?? null;
  const checkouts = [...day.checkouts].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  for (const c of checkouts) {
    const t = Date.parse(c.at);
    const zone = day.zones.filter((z) => Date.parse(z.updatedAt) <= t).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0] ?? null;
    const slots = nudgeSlots(c.at, day.hours, params).map((s) => ({ ...s, room: nudgeSlotLoad(booked[s.from] ?? 0, forecastOf(s.from), params).room }));
    const d = nudge({ now: c.at, kitchenId: day.kitchenId, rush: nudgeRush(zone, c.at, params), cartForNow: true, shownToday: picks.filter((p) => p.who === c.who).length, slots }, params);
    reasons[d.chose.reason] = (reasons[d.chose.reason] ?? 0) + 1;
    if (!d.chose.show || !d.chose.slotFrom) continue;
    const from = d.chose.slotFrom;
    booked[from] = (booked[from] ?? 0) + 1;
    picks.push({ at: c.at, who: c.who, slotFrom: from });
    maxExpected = Math.max(maxExpected, nudgeSlotLoad(booked[from], forecastOf(from), params).expected);
  }
  return { nudges: picks.length, picks, reasons, maxExpected };
}
