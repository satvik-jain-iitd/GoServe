// Epic 7 (7-S10): the golden lunch rush. One made-up kitchen, 40 checkouts from 12:00 to 13:57 India time (one every
// 3 minutes, made-up codes c01 to c40), one zone row a minute from 12:00 to 14:30: slow 12:30 to 12:59, closed 13:00 to 13:14,
// else open. Forecast 12 orders an hour for 13, 14 and 15. Checked by hand: the rule picks 6 times (story 7-S10).
import { nudgeIstTime } from "../nudgeSlots";
import type { NudgeReplayDay } from "../nudgeReplay";
import type { NudgeZone } from "../nudgeRush";

const DAY = "2026-12-11";
const at = (minute: number) => new Date(Date.parse(nudgeIstTime(DAY, minute))).toISOString();

const zone = (m: number): NudgeZone =>
  m >= 750 && m <= 779 ? { kitchenId: "golden-k1", state: "slow", waiting: 7, riders: 3, updatedAt: at(m) }
    : m >= 780 && m <= 794 ? { kitchenId: "golden-k1", state: "closed", waiting: 10, riders: 3, updatedAt: at(m) }
      : { kitchenId: "golden-k1", state: "open", waiting: 2, riders: 3, updatedAt: at(m) };

export const NUDGE_GOLDEN_DAY: Readonly<NudgeReplayDay> = Object.freeze({
  kitchenId: "golden-k1",
  day: DAY,
  hours: { open: true, active: true, opensAt: "11:00", closesAt: "22:30" },
  forecastByHour: { 13: 12, 14: 12, 15: 12 },
  zones: Array.from({ length: 151 }, (_, i) => zone(720 + i)),
  checkouts: Array.from({ length: 40 }, (_, i) => ({ at: at(720 + 3 * i), who: `c${String(i + 1).padStart(2, "0")}` })),
  madeUp: true as const,
});
