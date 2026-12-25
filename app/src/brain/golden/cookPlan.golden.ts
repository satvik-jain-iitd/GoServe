// 5-S26: six made-up days that never change, so every cook plan params change is tried on the same days (5-S11).
// Kitchen k-test, 12 Dec 2026. Each saved plan was made by running cookPlan once with cook_plan_waves@1 and pasting it.
// sold and cooked are written by hand; cooked is a made-up cook count. No person in it. Times are UTC (IST less 5:30).
import type { CookCard } from "../cookCard";
import type { CookLine, CookPlanChose, CookPlanDish, CookPlanSeen } from "../cookPlan";
import type { CookDemand } from "../cookWaves";
import type { IsoTime } from "../time";

export type CookPlanDayResult = { dishId: string; readyBy: IsoTime; sold: number; cooked: number; soldOutAt: IsoTime | null };
export type CookPlanDay = { name: string; madeUp: true; seen: CookPlanSeen; saved: CookPlanChose; results: CookPlanDayResult[] };

/** "06:30" UTC on the day. */
const z = (hm: string): IsoTime => `2026-12-12T${hm}:00.000Z`;
/** A 30 minute slot from a UTC start. */
const s = (hm: string, portions: number): CookDemand => {
  const [h, m] = hm.split(":").map(Number);
  const end = h * 60 + m + 30;
  return { from: z(hm), to: z(`${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`), portions };
};
const DAL: CookCard = { dishId: "d-dal", dishName: "Dal Tadka", mode: "batch", portionsPerBatch: 20, smallestBatch: 10, cookMin: 40, holdMin: 120 };
const RICE: CookCard = { dishId: "d-rice", dishName: "Jeera Rice", mode: "batch", portionsPerBatch: 20, smallestBatch: 10, cookMin: 30, holdMin: 90 };
const ROTI: CookCard = { dishId: "d-roti", dishName: "Roti", mode: "to_order", portionsPerBatch: null, smallestBatch: null, cookMin: null, holdMin: null };
/** The 5-S05 lunch slots: IST 12:00 to 14:30. */
const lunch = (k: number): CookDemand[] => [s("06:30", 12 * k), s("07:00", 20 * k), s("07:30", 16 * k), s("08:00", 8 * k), s("08:30", 4 * k)];
const dish = (card: CookCard, demand: CookDemand[]): CookPlanDish => ({ dishId: card.dishId, dishName: card.dishName, card, demand });
const seen = (dishes: CookPlanDish[], potLimit: number | null = null): CookPlanSeen => ({ now: z("00:30"), kitchenId: "k-test", day: "2026-12-12", potLimit, dishes });
const line = (c: CookCard, portions: number, batches: number[], small: boolean, startBy: string, readyBy: string, forecast: number): CookLine =>
  ({ dishId: c.dishId, dishName: c.dishName, portions, batches, small, startBy: z(startBy), readyBy: z(readyBy), forecast });
const plan = (lines: CookLine[], more: Partial<CookPlanChose> = {}): CookPlanChose =>
  ({ basis: "forecast", lines, clashes: [], limitKnown: false, noCard: [], toOrder: [], ...more });
const res = (c: CookCard, readyBy: string, sold: number, cooked: number, soldOutAt: string | null = null): CookPlanDayResult =>
  ({ dishId: c.dishId, readyBy: z(readyBy), sold, cooked, soldOutAt: soldOutAt === null ? null : z(soldOutAt) });

export const COOK_PLAN_DAYS: readonly CookPlanDay[] = Object.freeze([
  {
    name: "quiet", madeUp: true,
    seen: seen([dish(DAL, [s("06:30", 6), s("07:00", 8), s("07:30", 4)])]),
    saved: plan([line(DAL, 20, [20], false, "05:40", "06:20", 18)]),
    results: [res(DAL, "06:20", 17, 20)],
  },
  {
    name: "rush", madeUp: true,
    seen: seen([dish(DAL, lunch(1)), dish(RICE, lunch(1))]),
    saved: plan([
      line(DAL, 60, [20, 20, 20], false, "05:40", "06:20", 48),
      line(RICE, 40, [20, 20], false, "05:50", "06:20", 32),
      line(RICE, 30, [20, 10], false, "06:50", "07:20", 24),
      line(DAL, 20, [20], false, "07:10", "07:50", 12),
      line(RICE, 10, [10], true, "07:50", "08:20", 4),
    ]),
    results: [res(DAL, "06:20", 50, 60), res(RICE, "06:20", 30, 40), res(RICE, "07:20", 26, 30), res(DAL, "07:50", 11, 20), res(RICE, "08:20", 3, 10)],
  },
  {
    name: "zero orders", madeUp: true,
    seen: seen([dish(DAL, lunch(0))]),
    saved: plan([], { basis: "none" }),
    results: [],
  },
  {
    name: "sold out", madeUp: true,
    seen: seen([dish(DAL, [s("06:30", 20), s("07:00", 28)])]),
    saved: plan([line(DAL, 60, [20, 20, 20], false, "05:40", "06:20", 48)]),
    results: [res(DAL, "06:20", 60, 60, "07:25")],
  },
  {
    name: "pot clash", madeUp: true,
    seen: seen([dish(DAL, [s("06:30", 48)]), dish(RICE, [s("06:30", 36)])], 4),
    saved: plan([line(DAL, 60, [20, 20, 20], false, "05:40", "06:20", 48), line(RICE, 40, [20, 20], false, "05:50", "06:20", 36)], {
      clashes: [{ from: z("05:50"), to: z("06:20"), needs: 5, limit: 4, dishes: ["Dal Tadka", "Jeera Rice"] }], limitKnown: true,
    }),
    results: [res(DAL, "06:20", 45, 60), res(RICE, "06:20", 38, 40)],
  },
  {
    name: "to order only", madeUp: true,
    seen: seen([dish(ROTI, [s("06:30", 60), s("07:00", 50)])]),
    saved: plan([], { toOrder: [{ dishId: "d-roti", dishName: "Roti", portions: 121 }] }),
    results: [],
  },
] satisfies CookPlanDay[]);
