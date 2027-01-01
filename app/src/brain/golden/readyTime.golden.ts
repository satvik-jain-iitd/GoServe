// Epic 2 (2-S13): the golden set of the ready-time guess. 40 made-up orders, no name, phone or place.
// `expect` is written from the story's numbers, not from a run, so the SQL copy (2-S16) is checked against the same answers.
import type { ReadyTimeOrder } from "../readyTime.params";
import type { ReadyTimeScore } from "../readyTimeScore";

export type ReadyTimeGoldenKitchen = { kitchenId: string; name: string; fixedPrepMin: number; madeUp: true; orders: ReadyTimeOrder[] };

const MIN = 60_000, DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();
const order = (orderId: string, acc: number, readyMin: number | null, cancelMin: number | null = null): ReadyTimeOrder => ({
  orderId, acceptedAt: iso(acc), readyAt: readyMin === null ? null : iso(acc + readyMin * MIN), cancelledAt: cancelMin === null ? null : iso(acc + cancelMin * MIN), itemCount: 1, lineCount: 1,
});

// Kitchen A: three a day at 13:00, 13:15 and 13:30 India time from 28 Nov 2026, each cooked in 12 minutes.
// Order 32 is a tap-through (20 seconds), 33 a forgotten tap (105 minutes), 34 is cancelled after 4 minutes.
const aAt = (i: number) => Date.parse("2026-11-28T07:30:00.000Z") + Math.floor((i - 1) / 3) * DAY + ((i - 1) % 3) * 15 * MIN;
const aCook = (i: number) => (i === 32 ? 1 / 3 : i === 33 ? 105 : i === 34 ? null : 12);
const A_ORDERS = Array.from({ length: 34 }, (_, k) => order(`golden-a-${String(k + 1).padStart(2, "0")}`, aAt(k + 1), aCook(k + 1), k + 1 === 34 ? 4 : null));

// Kitchen B: 20:00 India time on 1 to 6 Dec 2026.
const B_COOK = [25, 25, 26, 24, 31, 25];
const B_ORDERS = B_COOK.map((cook, k) => order(`golden-b-0${k + 1}`, Date.parse("2026-12-01T14:30:00.000Z") + k * DAY, cook));

export const READY_TIME_GOLDEN: Readonly<{ kitchens: ReadyTimeGoldenKitchen[]; expect: Record<string, { rule: ReadyTimeScore; medianGuessFrom: number | null }> }> = Object.freeze({
  kitchens: [
    { kitchenId: "golden-a", name: "Kitchen A", fixedPrepMin: 15, madeUp: true as const, orders: A_ORDERS },
    { kitchenId: "golden-b", name: "Kitchen B", fixedPrepMin: 20, madeUp: true as const, orders: B_ORDERS },
  ],
  expect: {
    // 31 usable orders, each 3 minutes early against 15; 3 of 34 dropped.
    "golden-a": { rule: { n: 31, dropped: 3, maeMin: 3, biasMin: -3, withinShare: 1, lateShare: 0, trusted: true }, medianGuessFrom: 31 },
    // misses 5, 5, 6, 4, 11, 5 against 20: average 6, two of six more than 5 late.
    "golden-b": { rule: { n: 6, dropped: 0, maeMin: 6, biasMin: 6, withinShare: 0, lateShare: 2 / 6, trusted: true }, medianGuessFrom: null },
  },
});
