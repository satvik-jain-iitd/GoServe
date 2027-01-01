// Story #345: POST /quote. Lines + address + optional coupon in, the one bill out. The data sources are injected so the tests need no network.
// Prices come from the catalog, never from the request. Reads use the project's own URL; rules come from the versioned params row `quote_rules`.
import { serverKey, publicKey, keyHeaders } from "../_shared/server.ts";
import { askQuote, type Ask, type Asked, type Refusal, nothingToPay, picksFor, quote, feeRules, DEFAULT_RULES, DEFAULT_SWAP_PCT, type Catalog, type Coupon, type MenuRow, type Quote, type Rules } from "./quote.ts";
import { withRunLog, writeRunLog } from "../_shared/runlog.ts";
import { withCors } from "../_shared/cors.ts";

export type Offer = { code: string; title: string; saves_paise: number };
export type Deps = {
  catalog: (kitchenId: string, menuItemIds: string[], optionIds: string[]) => Promise<Catalog>;
  rules: (kitchenId: string, feeAsOf: string | null) => Promise<Rules>;   // story 1774: feeAsOf is the time of the fee the customer's app loaded; null is the live fee
  session: (req: Request) => Promise<string | null>;   // who is asking: the login's user id, or null
  coupon: (code: string, session: string | null) => Promise<Coupon | null>;
  coupons: (session: string | null) => Promise<Coupon[]>;   // story #346: every coupon valid now (the database decides); story #579: plus this customer's own
  validate: (menuItemId: string, optionIds: string[]) => Promise<{ ok: true } | { ok: false; error: string; message: string }>;
  firstOrder: (kitchenId: string) => Promise<boolean>;
  // story #619 layer b (optional, so a caller without them just has no alternatives): every dish of the kitchen, and the admin's swap discount percent
  menu?: (kitchenId: string) => Promise<MenuRow[]>;
  swapPct?: () => Promise<number>;
  earlyFriend?: (session: string, pin: string, itemTotal: number) => Promise<number>;   // story #1145: the early-friend gift in paise the database would give this customer at this pin for this cart (0 when none)
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LINES = 30;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const bad = () => json(400, { ok: false, error: "invalid_request" });

type Line = Ask;
// Story 1774: an optional fee_as_of that is not a time is ignored (the live fee), never an error for the customer.
const timeOf = (v: unknown): string | null => { const t = typeof v === "string" && v.length > 0 && v.length <= 40 ? Date.parse(v) : NaN; return Number.isFinite(t) ? new Date(t).toISOString() : null; };
export function parse(b: any): { kitchen: string; lines: Line[]; code: string | null; none: boolean; pin: string; feeAsOf: string | null; ask: boolean } | null {
  if (!b || typeof b !== "object" || !UUID.test(b.kitchen_id) || !Array.isArray(b.lines) || b.lines.length > MAX_LINES) return null;
  if (typeof b.address?.pin_code !== "string" || !/^\d{6}$/.test(b.address.pin_code)) return null;
  if (b.coupon_code != null && (typeof b.coupon_code !== "string" || b.coupon_code.length > 40)) return null;
  if (b.no_coupon != null && typeof b.no_coupon !== "boolean") return null;   // story #589: true means no coupon, not even the best one
  if (b.no_coupon === true && b.coupon_code) return null;
  const lines: Line[] = [];
  for (const l of b.lines) {
    const ids = l?.option_ids ?? [];
    if (!UUID.test(l?.menu_item_id) || !Array.isArray(ids) || ids.length > 20 || !ids.every((i: unknown) => typeof i === "string" && UUID.test(i))) return null;
    lines.push({ menu_item_id: l.menu_item_id, qty: l.qty, option_ids: ids, ...(l.swap === true ? { swap: true } : {}), ...(l.out === true ? { out: true } : {}) });
  }
  return { kitchen: b.kitchen_id, lines, code: b.coupon_code ? b.coupon_code.trim().toUpperCase() : null, none: b.no_coupon === true, pin: b.address.pin_code, feeAsOf: timeOf(b.fee_as_of), ask: b.ask === true };
}

// The quote itself, shared with POST /orders (#347): one way to price a cart. Throws when a data source fails.
export type Priced = Quote & { offers: Offer[]; early_friend_paise?: number };
type Q = { kitchen: string; lines: Line[]; code: string | null; none: boolean; pin: string; feeAsOf?: string | null };
export async function runQuote(deps: Deps, q: Q, session?: string | null): Promise<Priced | Refusal>;
export async function runQuote(deps: Deps, q: Q, session: string | null, ask: true): Promise<Asked<Priced> | Refusal>;   // CR-0101: the bill's own question; see askQuote
export async function runQuote(deps: Deps, q: Q, session: string | null = null, ask = false): Promise<Priced | Asked<Priced> | Refusal> {
  const catalog = await deps.catalog(q.kitchen, q.lines.map((l) => l.menu_item_id), q.lines.flatMap((l) => l.option_ids));
  const checks = new Map<string, Awaited<ReturnType<Deps["validate"]>>>();
  for (const l of q.lines) if (catalog.dishes[l.menu_item_id] && l.option_ids.every((o) => catalog.options[o])) checks.set(l.menu_item_id + l.option_ids.join(), await deps.validate(l.menu_item_id, l.option_ids));
  // story #619 layer b: only when a requested dish is sold out do we read the whole menu and the percent, and check the pick can be ordered with no add-ons
  const soldOut = q.lines.some((l) => catalog.dishes[l.menu_item_id]?.available === false);
  const menu = soldOut && deps.menu ? await deps.menu(q.kitchen) : [];
  const swap_pct = soldOut && deps.swapPct ? Math.min(50, Math.max(0, Math.floor(await deps.swapPct()))) : DEFAULT_SWAP_PCT;
  for (let more = soldOut; more;) {   // a pick that needs add-ons makes room for the next nearest, which is checked in its turn
    more = false;
    for (const alt of Object.values(picksFor(q.lines, catalog.dishes, menu, swap_pct, (id) => checks.get(id)?.ok !== false))) {
      if (alt && !checks.has(alt.menu_item_id)) { checks.set(alt.menu_item_id, await deps.validate(alt.menu_item_id, [])); more = true; }
    }
  }
  const typed = q.code ? await deps.coupon(q.code, session) : null;
  if (q.code && !typed) return { ok: false, error: "coupon_invalid", message: `${q.code} is not a valid code.` };
  // A pick for an option the catalog does not know is refused by the same code the database function uses.
  const validate = (id: string, opts: string[]) => checks.get(id + opts.join()) ?? { ok: false as const, error: "unknown_option", message: "This option is not on this dish." };
  const rules = await deps.rules(q.kitchen, q.feeAsOf ?? null);
  // Story #346: try every valid coupon on this cart. The ones that apply are the offers; the best saving is applied (a tie: the smaller code), unless the customer typed a code.
  const list = await deps.coupons(session);
  const first = list.some((c) => c.first_order_only) || typed?.first_order_only ? await deps.firstOrder(q.kitchen) : false;
  const input = { lines: q.lines, first_order: first, menu, swap_pct };
  const forSale: Catalog = { ...catalog, dishes: Object.fromEntries(Object.values(catalog.dishes).map((d) => [d.id, { ...d, available: true }])) };
  // story #1145: the early-friend gift, from the database's one rule; shown on the bill and taken off what is paid. A request can never name it.
  const gifts = new Map<number, Promise<number>>();
  const giftFor = (total: number) => { if (!session || !deps.earlyFriend) return Promise.resolve(0); if (!gifts.has(total)) gifts.set(total, deps.earlyFriend(session, q.pin, total)); return gifts.get(total)!; };
  const price = async (lines: Line[], all = false): Promise<Priced | Refusal> => {
    const of = (c: Coupon | null) => quote({ ...input, lines }, all ? forSale : catalog, rules, c, validate);
    const offers: Offer[] = [];
    for (const c of list) {
      const r = of(c);
      if (r.ok && r.discount_paise - (r.swap_discount_paise ?? 0) > 0) offers.push({ code: c.code, title: c.title, saves_paise: r.discount_paise - (r.swap_discount_paise ?? 0) });   // the swap discount is not a coupon
    }
    offers.sort((a, b) => b.saves_paise - a.saves_paise || (a.code < b.code ? -1 : 1));
    const out = of(q.none ? null : typed ?? list.find((c) => c.code === offers[0]?.code) ?? null);
    if (!out.ok) return out;
    const gift = Math.max(0, Math.floor(await giftFor(out.item_total_paise)));
    return gift > 0 ? { ...out, offers, early_friend_paise: gift, to_pay_paise: Math.max(out.to_pay_paise - gift, 0) } : { ...out, offers };
  };
  return ask ? await askQuote<Priced>(input, catalog, validate, price, { ...nothingToPay(rules), offers: [] }) : await price(q.lines);
}

export const makeHandler = (deps: Deps) => async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  let body: unknown;
  try { body = await req.json(); } catch { return bad(); }
  const q = parse(body);
  if (!q) return bad();
  try {
    const session = await deps.session(req), out = q.ask ? await runQuote(deps, q, session, true) : await runQuote(deps, q, session);
    if (!out.ok) return json(422, out);
    const { effective: _effective, ...shown } = out;   // the lines to order are for POST /orders, not for the screen
    return json(200, { ...shown, kitchen_id: q.kitchen });
  } catch {
    return json(502, { ok: false, error: "quote_unavailable" });   // no detail: a database message must never reach an app
  }
};

// The real data sources: PostgREST with the project's own URL. Catalog and rpc use the caller-level anon key (menu_items and options are public to read).
// ponytail: no customer identity until phone login (#339), so first_order is false and a first-order coupon is refused.  Coupons (#346) come from the database with the service key.
const url = () => Deno.env.get("SUPABASE_URL")!;
const headers = (key: string) => (keyHeaders(key));
const anon = () => headers(publicKey());
const get = async (path: string, h: Record<string, string>) => {
  const res = await fetch(`${url()}/rest/v1/${path}`, { headers: h });
  if (!res.ok) throw new Error("read failed");
  return await res.json();
};
const rpc = async (fn: string, body: Record<string, unknown>) => {   // the coupon functions are for the service role only
  const key = serverKey();
  const res = await fetch(`${url()}/rest/v1/rpc/${fn}`, { method: "POST", headers: headers(key), body: JSON.stringify(body) });
  if (!res.ok) throw new Error("rpc failed");
  return await res.json();
};
export const live: Deps = {
  catalog: async (kitchenId, dishIds, optionIds) => {
    const dishes = await get(`menu_items?select=id,name,price_paise,available,veg&kitchen_id=eq.${kitchenId}&id=in.(${dishIds.join(",") || "null"})`, anon());
    const options = optionIds.length ? await get(`options?select=id,name,price_paise&id=in.(${optionIds.join(",")})`, anon()) : [];
    return { dishes: Object.fromEntries(dishes.map((d: any) => [d.id, d])), options: Object.fromEntries(options.map((o: any) => [o.id, o])) };
  },
  validate: async (menuItemId, optionIds) => {
    const res = await fetch(`${url()}/rest/v1/rpc/validate_options`, { method: "POST", headers: anon(), body: JSON.stringify({ p_menu_item: menuItemId, p_option_ids: optionIds }) });
    if (!res.ok) throw new Error("rpc failed");
    return await res.json();
  },
  rules: async (kitchenId, feeAsOf) => {
    const key = serverKey();   // params is not public to read
    const rows = await get(`params?select=value&kitchen_id=eq.${kitchenId}&session_id=eq.global&key=eq.quote_rules&order=version.desc&limit=1`, headers(key));
    const fee = await rpc("delivery_fee_at_v1", { p_as_of: feeAsOf });   // story 1774: one read path; null is the live fee (the settings value), a time is the fee live then, 12 hours at most. A failed read throws, so the quote is 502, never free (story 1755)
    return feeRules(rows.length ? { ...DEFAULT_RULES, ...rows[0].value } : DEFAULT_RULES, [{ value: { amount_paise: fee?.amount_paise } }]);
  },
  session: async (req) => {   // an anonymous user has a token too; anything that does not check out is no session
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    if (!token) return null;
    const res = await fetch(`${url()}/auth/v1/user`, { headers: { apikey: publicKey(), authorization: `Bearer ${token}` } });
    return res.ok ? ((await res.json()).id ?? null) : null;
  },
  earlyFriend: async (session, pin, itemTotal) => Number(await rpc("early_friend_for", { p_session: session, p_pin: pin, p_items: itemTotal })) || 0,
  coupon: async (code, session) => (await rpc("coupon_by_code_v2", { p_code: code, p_session: session })) as Coupon | null,
  coupons: async (session) => (await rpc("coupons_for_session_v2", { p_session: session })) as Coupon[],
  firstOrder: async () => false,
  menu: async (kitchenId) => await get(`menu_items?select=id,name,price_paise,available,veg&kitchen_id=eq.${kitchenId}`, anon()) as MenuRow[],
  swapPct: async () => {   // the admin's setting (migration 20261029100000); the default stands if it cannot be read
    try {
      const key = serverKey();   // settings is not public to read
      const rows = await get("settings?select=value&name=eq.swap_discount_pct&limit=1", headers(key));
      return rows.length && Number.isFinite(Number(rows[0].value)) ? Number(rows[0].value) : DEFAULT_SWAP_PCT;
    } catch { return DEFAULT_SWAP_PCT; }
  },
};
export const handler = withCors(withRunLog("quote", makeHandler(live), writeRunLog));   // story #356: one run_log row per call

if (import.meta.main) Deno.serve(handler);
