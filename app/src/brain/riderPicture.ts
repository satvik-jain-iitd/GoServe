// 4-S01: one shape for the full picture the rider rule saw. Ids and numbers only; null stays null.
// Web origin/main d7bd1305: decide_rider_rules_v2 refuses 0 or over 10 riders and two riders with one id
// (supabase/migrations/20261108200000_decide_rules.sql:18-21). The web gives 0 m or 999999 m for no place; we keep null.
import type { RiderRuleParams } from "./rider.params";
import type { IsoTime } from "./time";

export type RiderEntry = { id: string; free: boolean; metres: number | null; tripsToday: number; pingAgeS: number | null; rank: number | null };
export type RiderPicture = {
  now: IsoTime; orderId: string; kitchenId: string; readyAt: IsoTime | null; waitedS: number | null;
  why: "ready" | "retry" | "stack"; mode: "fewest_trips" | "nearest_band"; bandM: number; freshPingS: number;
  ridersOnline: number | null; riders: RiderEntry[]; old?: true;
};
export type RiderPictureProblem = "too_many_riders" | "personal_field" | "duplicate_rider" | "bad_field";
/** A golden case: any of `fine` is a fine pick, any of `forbidden` is never allowed. */
export type RiderGoldenCase = { id: string; picture: RiderPicture; fine: string[]; forbidden: string[]; why: string; madeUp: true };

const RIDER_ENTRY_KEYS: readonly string[] = ["id", "free", "metres", "tripsToday", "pingAgeS", "rank"];
const RIDER_PERSONAL_KEYS: readonly string[] = ["name", "phone", "lat", "lng", "address"];

/** An allow list per rider, so the diary guard is not copied here. The picture comes back as given. */
export function checkRiderPicture(p: unknown, params: RiderRuleParams): { ok: true; picture: RiderPicture } | { ok: false; reason: RiderPictureProblem; path: string } {
  if (!p || typeof p !== "object") return { ok: false, reason: "bad_field", path: "" };
  const riders = (p as { riders?: unknown }).riders;
  if (!Array.isArray(riders)) return { ok: false, reason: "bad_field", path: "riders" };
  if (riders.length > params.maxRiders) return { ok: false, reason: "too_many_riders", path: "riders" };
  const seen = new Set<string>();
  for (const [i, rider] of riders.entries()) {
    if (!rider || typeof rider !== "object") return { ok: false, reason: "bad_field", path: `riders.${i}` };
    for (const k of Object.keys(rider)) {
      if (RIDER_PERSONAL_KEYS.includes(k.toLowerCase())) return { ok: false, reason: "personal_field", path: `riders.${i}.${k}` };
      if (!RIDER_ENTRY_KEYS.includes(k)) return { ok: false, reason: "bad_field", path: `riders.${i}.${k}` };
    }
    const id = (rider as { id?: unknown }).id;
    if (typeof id !== "string") return { ok: false, reason: "bad_field", path: `riders.${i}.id` };
    if (seen.has(id)) return { ok: false, reason: "duplicate_rider", path: `riders.${i}.id` };
    seen.add(id);
  }
  return { ok: true, picture: p as RiderPicture };
}
