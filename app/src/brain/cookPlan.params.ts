// 5-S23: every number of the cook plan, in one versioned file (architecture.md 2.5).
import type { Params } from "./params";

export type CookPlanParams = Params & Readonly<{ safetyShare: number; leadMin: number; smallRatio: number }>;

export const COOK_PLAN_PARAMS: CookPlanParams = Object.freeze({
  version: "cook_plan_waves@1",
  safetyShare: 0.1, // cook 10% over the guess; Birisci and McGarvey (epic 5 industry row 2)
  leadMin: 10,      // start a wave this many minutes before it is needed
  smallRatio: 2,    // a wave this many times smaller than the biggest is folded in
});

export type CookScoreParams = Params & Readonly<{ shortWeight: number; minWaves: number; pilotDays: number }>;

export const COOK_SCORE_PARAMS: CookScoreParams = Object.freeze({
  version: "cook_plan_score@1",
  shortWeight: 2, // a short dish costs 2 times a wasted one; Birisci and McGarvey: managers acted as if short cost 1.6 to 2.7 times food cost
  minWaves: 50,   // a verdict needs this many waves
  pilotDays: 14,
});
