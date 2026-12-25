// 4-S24: every number of the rider rule, in one versioned place.
// Web origin/main d7bd1305: per_order_rules defaults (app/supabase/migrations/0035_sim_riders_serve_all.sql:38-40);
// eta_rules v2 (supabase/migrations/20261119150000_one_rider_speed.sql:11-12); 10 riders at most (supabase/migrations/20261108200000_decide_rules.sql:18).
import type { Params } from "./params";

export type RiderRuleParams = Params & Readonly<{
  mode: "fewest_trips" | "nearest_band";
  bandM: number;
  freshPingS: number;
  maxRiders: number;
  speedMPerMin: number;
  detour: number;
  realChoiceFloor: number;
}>;

export const RIDER_RULE_PARAMS: RiderRuleParams = Object.freeze({
  version: "rider_fewest_trips@1",
  mode: "fewest_trips",  // web per_order_rules pick
  bandM: 500,            // riders within this many metres of the nearest count as near (web near_band_m)
  freshPingS: 90,        // a ping older than this many seconds is stale (web fresh_ping_s)
  maxRiders: 10,         // the rule looks at most at this many riders (web decide_rules)
  speedMPerMin: 333.33,  // guessed rider speed, metres a minute (web eta_rules v2)
  detour: 1.3,           // road distance over straight distance (web eta_rules v2)
  realChoiceFloor: 200,  // a verdict needs this many real choices (first guess)
});

export type NearestFreshParams = Params & Readonly<{ freshPingS: number }>;

export const NEAREST_FRESH_PARAMS: NearestFreshParams = Object.freeze({
  version: "nearest_fresh@1",
  freshPingS: 90, // the second rule: the nearest free rider whose ping is younger than this (web fresh_ping_s)
});
