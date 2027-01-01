// 4-S06: the five numbers of the rider adviser, and its off switch (the daily cap starts at 0).
// Web origin/main d7bd1305: limits 1500 ms, confidence 0.70, cost cap 0.001 (ops/n8n/order/code/decide_result.js:5,19);
// daily cap default 0 (app/supabase/migrations/0039_jev_daily_cap.sql).
import type { AdviserCard } from "./adviserCard";
import type { Params } from "./params";

export type RiderAdviserParams = Params & Readonly<{
  model: string;
  maxLatencyMs: number;
  costCapUsd: number;
  minConfidence: number;
  maxOptions: number;
  dailyCap: number;
  instructions: string;
  quality: Readonly<{ goldenSize: number; minFine: number; maxForbidden: number; notBelowRule: boolean }>;
  card: Readonly<AdviserCard>;
}>;

export const RIDER_ADVISER_PARAMS: RiderAdviserParams = Object.freeze({
  version: "rider_adviser@1",
  model: "typesafe/jev-1.13", // the decision model of the owner's ladder (step 3)
  maxLatencyMs: 1500,         // web decide_result.js
  costCapUsd: 0.001,          // US dollars a call, web decide_result.js
  minConfidence: 0.7,         // web decide_result.js:5
  maxOptions: 5,              // riders shown to the model as A to E
  dailyCap: 0,                // the off switch: no call until a new version raises it (web 0039_jev_daily_cap.sql)
  instructions: "Which rider should get this order? Pick a free rider with a fresh ping, close to the kitchen, with few trips today.",
  quality: Object.freeze({ goldenSize: 40, minFine: 36, maxForbidden: 0, notBelowRule: true }), // 36 of 40 fine, none forbidden
  card: Object.freeze({
    adviser: "rider_adviser@1",
    expected_output_format: "{ choice: 'A' | 'B' | 'C' | 'D' | 'E' | 'none', confidence: 0 to 1 }",
    max_latency_ms: 1500,
    min_quality_score: 0.9, // 36 of 40
    cost_cap_per_call: 0.001,
    deterministic_fallback: "today's rule pick (rider_fewest_trips@1)",
  }),
});
