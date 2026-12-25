// Epic 3 (3-S09): the golden set of the promise rules, part 1: 20 made-up orders, 10 near and 10 far, in kitchens gk1 and gk2.
// Each `want` is worked out by hand from the formulas, not from a run:
// p80 = start + (n - 1) x 0.8 for run(start, n); sum = cook + 5 wait + straightM x stretch / 333 + 10 buffer;
// both rounded up to 5, floor 25, cap 60. Fewer than 20 past minutes: the fixed 45, version promise_p80_fallback@1.
// No name, phone, address or place in any case. Part 2 (3-S18) adds 5 rush and 5 thin cases.
import type { PromiseP80Seen } from "../promiseP80Seen";
import type { PromiseSumSeen } from "../promiseSum";

export type PromiseGoldenCase = {
  id: string; madeUp: true; group: "near" | "far" | "rush" | "thin";
  p80: PromiseP80Seen; sum: PromiseSumSeen; want: { fixed: number; p80: number; p80Version: string; sum: number };
};

const NOW = "2026-12-11T07:50:00.000Z"; // 13:20 India time
const P80 = "promise_p80@1", FALLBACK = "promise_p80_fallback@1";
/** start, start + 1, ... n values. */
const run = (start: number, n: number) => Array.from({ length: n }, (_, i) => start + i);

function c(
  id: string, group: PromiseGoldenCase["group"], kitchenId: string, pastMin: number[],
  s: { straightM: number; fixedPrepMin: number; cookGuessMin?: number; stretch?: number },
  want: PromiseGoldenCase["want"],
): PromiseGoldenCase {
  return {
    id, madeUp: true, group,
    p80: { now: NOW, kitchenId, hourIst: 13, pastMin },
    sum: { now: NOW, kitchenId, cookGuessMin: s.cookGuessMin ?? null, fixedPrepMin: s.fixedPrepMin, straightM: s.straightM, stretch: s.stretch ?? null },
    want,
  };
}

export const PROMISE_GOLDEN: readonly PromiseGoldenCase[] = Object.freeze([
  // near: straight metres under 1500
  c("near-01", "near", "gk1", run(21, 20), { straightM: 1000, fixedPrepMin: 15 }, { fixed: 45, p80: 40, p80Version: P80, sum: 35 }),          // p80 36.2; sum 33.9
  c("near-02", "near", "gk1", run(10, 20), { straightM: 1200, fixedPrepMin: 15 }, { fixed: 45, p80: 30, p80Version: P80, sum: 35 }),          // 25.2; 34.7
  c("near-03", "near", "gk1", run(5, 20), { straightM: 600, fixedPrepMin: 10 }, { fixed: 45, p80: 25, p80Version: P80, sum: 30 }),            // 20.2; 27.3
  c("near-04", "near", "gk1", run(1, 20), { straightM: 500, fixedPrepMin: 5 }, { fixed: 45, p80: 25, p80Version: P80, sum: 25 }),             // 16.2 to the floor; 22.0
  c("near-05", "near", "gk1", run(21, 19), { straightM: 1400, fixedPrepMin: 15, cookGuessMin: 12 }, { fixed: 45, p80: 45, p80Version: FALLBACK, sum: 35 }), // 19 values; 32.5
  c("near-06", "near", "gk2", run(30, 20), { straightM: 1000, fixedPrepMin: 20 }, { fixed: 45, p80: 50, p80Version: P80, sum: 40 }),          // 45.2; 38.9
  c("near-07", "near", "gk2", run(26, 20), { straightM: 1000, fixedPrepMin: 20, cookGuessMin: 8 }, { fixed: 45, p80: 45, p80Version: P80, sum: 30 }), // 41.2; 26.9
  c("near-08", "near", "gk2", run(20, 25), { straightM: 1300, fixedPrepMin: 15, stretch: 1.5 }, { fixed: 45, p80: 40, p80Version: P80, sum: 40 }), // 39.2; 35.9
  c("near-09", "near", "gk2", run(19, 21), { straightM: 800, fixedPrepMin: 15, stretch: 1.1 }, { fixed: 45, p80: 35, p80Version: P80, sum: 35 }),   // 35.0 exactly; 32.6
  c("near-10", "near", "gk2", run(40, 20), { straightM: 1499, fixedPrepMin: 25 }, { fixed: 45, p80: 60, p80Version: P80, sum: 50 }),          // 55.2; 45.9
  // far: straight metres over 4000
  c("far-01", "far", "gk1", run(21, 20), { straightM: 5000, fixedPrepMin: 15 }, { fixed: 45, p80: 40, p80Version: P80, sum: 50 }),            // 36.2; 49.5
  c("far-02", "far", "gk1", run(30, 20), { straightM: 5000, fixedPrepMin: 15, stretch: 1.5 }, { fixed: 45, p80: 50, p80Version: P80, sum: 55 }), // 45.2; 52.5
  c("far-03", "far", "gk1", run(35, 20), { straightM: 6000, fixedPrepMin: 15 }, { fixed: 45, p80: 55, p80Version: P80, sum: 55 }),            // 50.2; 53.4
  c("far-04", "far", "gk1", run(50, 20), { straightM: 8000, fixedPrepMin: 20 }, { fixed: 45, p80: 60, p80Version: P80, sum: 60 }),            // 65.2 to the cap; 66.2 to the cap
  c("far-05", "far", "gk1", run(21, 19), { straightM: 4500, fixedPrepMin: 10 }, { fixed: 45, p80: 45, p80Version: FALLBACK, sum: 45 }),       // 19 values; 42.6
  c("far-06", "far", "gk2", run(25, 20), { straightM: 4100, fixedPrepMin: 12 }, { fixed: 45, p80: 45, p80Version: P80, sum: 45 }),            // 40.2; 43.0
  c("far-07", "far", "gk2", run(28, 20), { straightM: 4100, fixedPrepMin: 12, stretch: 1.0 }, { fixed: 45, p80: 45, p80Version: P80, sum: 40 }), // 43.2; 39.3
  c("far-08", "far", "gk2", run(32, 20), { straightM: 5000, fixedPrepMin: 20, cookGuessMin: 15 }, { fixed: 45, p80: 50, p80Version: P80, sum: 50 }), // 47.2; 49.5
  c("far-09", "far", "gk2", run(20, 25), { straightM: 7000, fixedPrepMin: 15, stretch: 1.2 }, { fixed: 45, p80: 40, p80Version: P80, sum: 60 }), // 39.2; 55.2
  c("far-10", "far", "gk2", run(10, 30), { straightM: 4001, fixedPrepMin: 5 }, { fixed: 45, p80: 35, p80Version: P80, sum: 40 }),             // 33.2; 35.6
  // rush (3-S18): the 13:00 India hour, 20 or more past minutes from 40 to 60
  c("rush-01", "rush", "gk1", run(40, 21), { straightM: 2000, fixedPrepMin: 15 }, { fixed: 45, p80: 60, p80Version: P80, sum: 40 }),          // 56.0; 37.8
  c("rush-02", "rush", "gk1", run(41, 20), { straightM: 3000, fixedPrepMin: 20 }, { fixed: 45, p80: 60, p80Version: P80, sum: 50 }),          // 56.2; 46.7
  c("rush-03", "rush", "gk1", Array(20).fill(40), { straightM: 2500, fixedPrepMin: 15, cookGuessMin: 18 }, { fixed: 45, p80: 40, p80Version: P80, sum: 45 }), // 40.0; 42.8
  c("rush-04", "rush", "gk2", run(40, 20), { straightM: 3500, fixedPrepMin: 15, stretch: 1.4 }, { fixed: 45, p80: 60, p80Version: P80, sum: 45 }), // 55.2; 44.7
  c("rush-05", "rush", "gk2", [...Array(10).fill(40), ...Array(10).fill(50)], { straightM: 1500, fixedPrepMin: 25 }, { fixed: 45, p80: 50, p80Version: P80, sum: 50 }), // 50.0; 45.9
  // thin (3-S18): 19 or fewer past minutes, so the p80 rule falls back to the fixed 45
  c("thin-01", "thin", "gk1", run(30, 19), { straightM: 2000, fixedPrepMin: 15 }, { fixed: 45, p80: 45, p80Version: FALLBACK, sum: 40 }),     // 37.8
  c("thin-02", "thin", "gk1", [], { straightM: 1000, fixedPrepMin: 15 }, { fixed: 45, p80: 45, p80Version: FALLBACK, sum: 35 }),              // 33.9
  c("thin-03", "thin", "gk2", run(20, 5), { straightM: 3000, fixedPrepMin: 15 }, { fixed: 45, p80: 45, p80Version: FALLBACK, sum: 45 }),      // 41.7
  c("thin-04", "thin", "gk2", [35], { straightM: 6000, fixedPrepMin: 20 }, { fixed: 45, p80: 45, p80Version: FALLBACK, sum: 60 }),            // 58.4
  c("thin-05", "thin", "gk2", run(25, 10), { straightM: 800, fixedPrepMin: 10, cookGuessMin: 9 }, { fixed: 45, p80: 45, p80Version: FALLBACK, sum: 30 }), // 27.1
]);
