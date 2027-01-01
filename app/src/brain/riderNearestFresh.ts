// 4-S13: a second rule in the seat: the nearest free rider with a fresh ping. No network; it reads only its argument.
// Web origin/main d7bd1305: the usable, fresh ping idea of dispatch_candidates nearest_band (app/supabase/migrations/0035_sim_riders_serve_all.sql:66-77).
import type { Adviser } from "./adviser";
import { NEAREST_FRESH_PARAMS, type NearestFreshParams } from "./rider.params";
import type { RiderPicture } from "./riderPicture";
import type { RiderChose } from "./riderRule";

/** Fresh free riders first (all free riders when none is fresh), nearest wins, unknown metres last. */
export function nearestFreshAdviser(params: NearestFreshParams = NEAREST_FRESH_PARAMS): Adviser<RiderPicture, RiderChose> {
  return {
    name: "nearest_fresh",
    version: params.version.split("@")[1] ?? params.version,
    async advise(seen) {
      const free = seen.riders.filter((x) => x.free);
      const fresh = free.filter((x) => x.pingAgeS !== null && x.pingAgeS <= params.freshPingS);
      const pool = fresh.length ? fresh : free;
      const best = [...pool].sort((a, b) => (a.metres ?? Infinity) - (b.metres ?? Infinity))[0];
      return { riderId: best?.id ?? "none" };
    },
  };
}
