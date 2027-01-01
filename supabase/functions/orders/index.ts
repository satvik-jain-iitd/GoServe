// Story #354: POST /orders/{id}/rating in the same function (the food and rider scores of a delivered order).
// Story #347: POST /orders. Re-quote the cart (the only bill math, #345), compare with the price the customer saw, then place the order in one
// database transaction (place_order_v3), which asks who places it (a person who signed in; two cash orders on the way at most) and checks the kitchen, the dishes, the add-ons and the item total again.
// The same idempotency key answers the same order. The data sources are injected so the tests need no network.
import { serverKey, keyHeaders } from "../_shared/server.ts";
import { live as liveQuote, parse, runQuote, type Deps as QuoteDeps } from "../quote/index.ts";
import { withRunLog, writeRunLog } from "../_shared/runlog.ts";
import { withCors } from "../_shared/cors.ts";

type Placed = { ok: true; created: boolean; order: Record<string, unknown> } | { ok: false; error: string; message: string };
export type Deps = QuoteDeps & {
  existing: (session: string, key: string) => Promise<Record<string, unknown> | null>;   // story #537: the order this caller already made with this key
  rate: (order: string, session: string, food: number, rider: number | null, comment: string | null) => Promise<{ ok: true } | { ok: false; error: string; message: string }>;   // story #354
  place: (session: string, key: string, kitchen: string, lines: unknown, address: string, itemTotal: number, bill: Record<string, unknown>, drop: Drop | null, instructions: string | null, pin: string, more: More) => Promise<Placed>;   // story #1145: the pin of the address the order goes to
  needsPoint: () => Promise<boolean>;   // story 1528: the settings switch order_needs_point. Read only for an order with no point.
};
// 24 Dec: how it will be paid (an order that is still being paid must not ring in the kitchen), the landmark apart from the address, and the app that sent it.
// 25 Dec (CR-0147, part 7): an order for later carries the start of its half hour. The database judges the time; here only its shape.
export type More = { method: "cod" | "online"; landmark: string | null; platform: "ios" | "android" | "other" | null; version: string | null; deliver_from?: string };
const LATER = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const short = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const moreOf = (b: any): More | null => {
  const method = b?.method ?? "cod", platform = b?.app?.platform ?? null;
  if (method !== "cod" && method !== "online") return null;
  const later = b?.deliver_from ?? null;
  if (later !== null && (typeof later !== "string" || !LATER.test(later) || Number.isNaN(Date.parse(later)))) return null;
  return { ...(later ? { deliver_from: new Date(later).toISOString() } : {}), method, landmark: short(b?.address?.landmark, 120), platform: ["ios", "android", "other"].includes(platform) ? platform : null, version: short(b?.app?.version, 40) };
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const bad = () => json(400, { ok: false, error: "invalid_request" });
const RATING_STATUS: Record<string, number> = { order_not_found: 404, not_delivered: 409, already_rated: 409 };   // anything else the database refuses is 422
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ORDER_FIELDS = ["id", "kitchen_id", "status", "total_paise", "address", "items", "bill", "created_at", "instructions"];

async function rateOrder(deps: Deps, req: Request, id: string, b: any): Promise<Response> {
  const food = b?.food_score, rider = b?.rider_score ?? null, note = b?.comment ?? null;
  if (!UUID.test(id) || !Number.isInteger(food) || (rider !== null && !Number.isInteger(rider)) || (note !== null && typeof note !== "string")) return bad();
  try {
    const session = await deps.session(req);
    if (!session) return json(401, { ok: false, error: "unauthorized" });
    const res = await deps.rate(id, session, food, rider, note === null ? null : note.trim() || null);
    return res.ok ? json(200, { ok: true }) : json(RATING_STATUS[res.error] ?? 422, { ok: false, error: res.error, message: res.message });
  } catch {
    return json(502, { ok: false, error: "order_unavailable" });   // no detail: a database message must never reach an app
  }
}

// Story #935: one optional note for the kitchen, up to 200 characters. Blank is none; not text is a bad request; too long is refused in plain words, before anything is placed.
const NOTE_MAX = 200;
const noteOf = (v: unknown): { ok: true; note: string | null } | { ok: false } =>
  v === undefined || v === null ? { ok: true, note: null } : typeof v === "string" ? { ok: true, note: v.trim() || null } : { ok: false };

// Story 905: the customer app's device fix, saved on the order. A missing or bad fix is null.
// Story 1528: every order has an exact point. With the settings switch order_needs_point on, an order with no point is refused here and again in place_order_v3.
// The switch starts off: it goes on only after every live build sends a point. Off, an order with no point still goes, as before.
const POINT_REQUIRED = { ok: false, error: "point_required", message: "Set your place on the map to place the order." };
type Drop = { lat: number; lng: number };
const dropOf = (a: { lat?: unknown; lng?: unknown } | undefined): Drop | null =>
  typeof a?.lat === "number" && typeof a?.lng === "number" && Math.abs(a.lat) <= 90 && Math.abs(a.lng) <= 180 ? { lat: a.lat, lng: a.lng } : null;

export const makeHandler = (deps: Deps) => async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  let b: any;
  try { b = await req.json(); } catch { return bad(); }
  const rating = new URL(req.url).pathname.match(/\/orders\/([^/]+)\/rating\/?$/);
  if (rating) return await rateOrder(deps, req, rating[1], b);
  const q = parse(b);
  const key = b?.idempotency_key, expected = b?.expected_to_pay_paise, text = b?.address?.text;
  if (!q || typeof key !== "string" || key.length < 8 || key.length > 64 || !Number.isInteger(expected) || expected < 0
    || typeof text !== "string" || text.trim().length === 0 || text.length > 300) return bad();
  const note = noteOf(b?.instructions), more = moreOf(b);
  if (!note.ok || !more) return bad();
  if (note.note && note.note.length > NOTE_MAX) return json(422, { ok: false, error: "instructions_too_long", message: `Keep the note to ${NOTE_MAX} characters.` });
  try {
    const session = await deps.session(req);
    if (!session) return json(401, { ok: false, error: "unauthorized" });
    // A retry (a double tap, a phone that retried after a drop) gets the order it already made, before the dish or the price is looked at again.
    const prior = await deps.existing(session, key);
    if (prior) return json(200, { ok: true, created: false, order: Object.fromEntries(ORDER_FIELDS.map((f) => [f, prior[f]])) });
    const drop = dropOf(b?.address);
    if (!drop && await deps.needsPoint().catch(() => false)) return json(422, POINT_REQUIRED);   // a read that fails counts as off here: place_order_v3 checks the switch again, so an old build never gets a 502 for it   // after the retry answer above: an order that exists is never refused
    const out = await runQuote(deps, q, session);
    if (!out.ok) return json(422, out.error === "dish_sold_out" ? { ...out, error: "sold_out" } : out);   // story #619: the refusal carries the server's alternative
    const quote = { ...out, kitchen_id: q.kitchen };
    if (out.to_pay_paise !== expected) return json(409, { ok: false, error: "price_changed", message: "A price changed. Check the bill again.", quote });
    const { ok: _ok, lines: _lines, offers: _offers, effective, ...bill } = out;   // the offers are for the screen, not for the order; story #619: a swap orders the lines after the swap, not the sold-out one
    const res = await deps.place(session, key, q.kitchen, effective ?? q.lines, text.trim(), out.item_total_paise, { ...bill, lines: out.lines }, drop, note.note, q.pin, more);
    if (!res.ok) return json(res.error === "price_changed" ? 409 : 422, { ok: false, error: res.error, message: res.message });
    const order = Object.fromEntries(ORDER_FIELDS.map((f) => [f, res.order[f]]));
    return json(res.created ? 201 : 200, { ok: true, created: res.created, order });
  } catch {
    return json(502, { ok: false, error: "order_unavailable" });   // no detail: a database message must never reach an app
  }
};

// The real data sources. The login is read from the caller's own token (an anonymous user has one too); the order is written with the service key.
const live: Deps = {
  ...liveQuote,
  existing: async (session, key) => {
    const service = serverKey();
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/orders?select=${ORDER_FIELDS.join(",")}&session_id=eq.${encodeURIComponent(session)}&client_order_key=eq.${encodeURIComponent(key)}&limit=1`,
      { headers: keyHeaders(service, false) });
    if (!res.ok) throw new Error("read failed");
    return (await res.json())[0] ?? null;
  },
  rate: async (order, session, food, rider, comment) => {
    const service = serverKey();
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/rate_order_v2`, {
      method: "POST", headers: keyHeaders(service),
      body: JSON.stringify({ p_order: order, p_session: session, p_food: food, p_rider: rider, p_comment: comment }),
    });
    if (!res.ok) throw new Error("rate failed");
    return await res.json();
  },
  place: async (session, key, kitchen, lines, address, itemTotal, bill, drop, instructions, pin, more) => {
    const service = serverKey();
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${more.deliver_from ? "place_order_later_v1" : "place_order_v3"}`, {   // the door for an order with a time stands only where the AI part is laid; no app offers a time without it
      method: "POST", headers: keyHeaders(service),
      body: JSON.stringify({ p: { session, key, kitchen, lines, address, item_total: itemTotal, bill, drop_lat: drop?.lat ?? null, drop_lng: drop?.lng ?? null, instructions, pin, ...more } }),
    });
    if (!res.ok) throw new Error("place failed");
    return await res.json();
  },
  needsPoint: async () => {
    const service = serverKey();   // settings is not public to read
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/settings?select=value&name=eq.order_needs_point&limit=1`, { headers: keyHeaders(service, false) });
    if (!res.ok) throw new Error("read failed");
    return (await res.json())[0]?.value === true;   // no row: off
  },
};
export const handler = withCors(withRunLog("orders", makeHandler(live), writeRunLog));   // story #356: one run_log row per call

if (import.meta.main) Deno.serve(handler);
