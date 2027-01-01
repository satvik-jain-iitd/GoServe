// Story #342: GET /serviceability?lat=&lng=. Which kitchens can deliver to this place, how soon, and whether each is open.
// Out of range: serviceable false and request_here true (the app offers 'Request here', which saves a row in `waitlist`).
// The data source is injected so the tests need no network; the real one reads kitchens with the project's anon key (kitchens are public to read).
import { publicKey, keyHeaders } from "../_shared/server.ts";
import { serviceability, type KitchenRow } from "./serviceability.ts";
import { withRunLog, writeRunLog } from "../_shared/runlog.ts";
import { withCors } from "../_shared/cors.ts";

export type Deps = { kitchens: () => Promise<KitchenRow[]>; now: () => Date };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const num = (s: string | null, max: number) => {
  const n = s === null || s.trim() === "" ? NaN : Number(s);
  return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
};

export const makeHandler = (deps: Deps) => async (req: Request): Promise<Response> => {
  if (req.method !== "GET") return new Response(null, { status: 405, headers: { allow: "GET" } });
  const q = new URL(req.url).searchParams;
  const lat = num(q.get("lat"), 90), lng = num(q.get("lng"), 180);
  if (lat === null || lng === null) return json(400, { ok: false, error: "invalid_place" });
  const pin = /^[0-9]{6}$/.test(q.get("pin") ?? "") ? q.get("pin") : null;   // story #1102: the pin the map read for this place, so the strip and the save use one rule
  try {
    return json(200, serviceability({ lat, lng }, await deps.kitchens(), deps.now(), pin));
  } catch {
    return json(502, { ok: false, error: "serviceability_unavailable" });   // no detail: a database message must never reach an app
  }
};

const COLUMNS = "id,name,lat,lng,radius_m,prep_minutes,busy_until,open,active,opens_at,closes_at,pin_codes";
const live: Deps = {
  now: () => new Date(),
  kitchens: async () => {
    const key = publicKey();
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/kitchens?select=${COLUMNS}`, { headers: keyHeaders(key, false) });
    if (!res.ok) throw new Error("kitchens read failed");
    return await res.json();
  },
};
export const handler = withCors(withRunLog("serviceability", makeHandler(live), writeRunLog));   // story #356: one run_log row per call

if (import.meta.main) Deno.serve(handler);
