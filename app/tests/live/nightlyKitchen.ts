// Story 1864 layer (b1): the nightly run's own kitchen, made and removed through PostgREST with the dev service key. assertDev runs before every call.
import { assertDev, type Conn } from "./nightlyDev";

export const NIGHTLY_KITCHEN_ID = "00000000-0000-4000-8000-00000000d864";
export const NIGHTLY_DISH_ID = "00000000-0000-4000-8000-00000000d865";
export const NIGHTLY_PIN = "999864";   // no seeded kitchen serves this pin, so a real order can only reach this kitchen
// Port Blair: at least 1,600 km from every seeded kitchen (Hyderabad 1,672, Patna 1,747, Chhatarpur 2,025, Mumbai 2,287, Delhi 2,478). Dispatch ranks online riders by distance to the order's kitchen (dispatch_candidates), so a seeded rider is never nearer to this kitchen than the nightly rider (0 m), and the nightly rider is never nearer to a seeded kitchen than that kitchen's own riders.
export const NIGHTLY_LAT = 11.6234, NIGHTLY_LNG = 92.7265;
export type RoleIds = { kitchen: string; rider: string; admin: string; rider2?: string };

const rest = async (c: Conn, method: string, path: string, body?: unknown) => {
  assertDev(c.url, c.key);
  const res = await (c.fetch ?? fetch)(`${c.url}/rest/v1/${path}`, { method, headers: { apikey: c.key, authorization: `Bearer ${c.key}`, "content-type": "application/json", prefer: "resolution=merge-duplicates,return=minimal" }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status >= 300) throw new Error(`nightly: ${method} ${path.split("?")[0]} failed (${res.status}) ${(await res.text()).slice(0, 200)}`);
};

// Tables with a kitchen_id foreign key that does not cascade (0001, 0008, 0011). decision_log also points at orders (order_id), so it goes before orders.
// order_events cannot be deleted through PostgREST: a trigger refuses it unless goserve.reset is on, which only a SQL function sets. So cleanup calls nightly_clear_v1 first (migration 20261202120000, service role, dev only, this kitchen only): it removes the kitchen's events, decisions and orders.
export const CHILDREN = ["decision_log", "run_log", "params", "feedback", "orders", "menu_items", "kitchen_staff"];

const rpc = async (c: Conn, fn: string, jwt: string, body: unknown) => {
  assertDev(c.url, c.key);
  const res = await (c.fetch ?? fetch)(`${c.url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: c.key, authorization: `Bearer ${jwt}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (res.status >= 300) throw new Error(`nightly: ${fn} failed (${res.status}) ${(await res.text()).slice(0, 200)}`);
};

/** Deletes everything the nightly kitchen owns. Safe to run when nothing exists. Order: children first (foreign keys). */
export async function cleanupNightlyKitchen(c: Conn, ids?: RoleIds): Promise<void> {
  assertDev(c.url, c.key);
  const k = `eq.${NIGHTLY_KITCHEN_ID}`;
  await rpc(c, "nightly_clear_v1", c.key, { p_kitchen: NIGHTLY_KITCHEN_ID });
  for (const t of CHILDREN) await rest(c, "DELETE", `${t}?kitchen_id=${k}`);
  if (ids) {
    await rest(c, "DELETE", `riders?user_id=eq.${ids.rider}`);
    if (ids.rider2) await rest(c, "DELETE", `riders?user_id=eq.${ids.rider2}`);
    await rest(c, "DELETE", `admins?user_id=eq.${ids.admin}`);
  }
  await rest(c, "DELETE", `kitchens?id=${k}`);
}

/** Leftovers out, then one kitchen in the nightly pin with one dish, and the kitchen, rider and admin role rows. */
export async function seedNightlyKitchen(c: Conn, ids: RoleIds): Promise<void> {
  assertDev(c.url, c.key);
  await cleanupNightlyKitchen(c, ids);
  await rest(c, "POST", "kitchens", { id: NIGHTLY_KITCHEN_ID, name: "Nightly test kitchen", pin_codes: [NIGHTLY_PIN], open: true, active: true, opens_at: "00:00", closes_at: "23:59", lat: NIGHTLY_LAT, lng: NIGHTLY_LNG });
  await rest(c, "POST", "menu_items", { id: NIGHTLY_DISH_ID, kitchen_id: NIGHTLY_KITCHEN_ID, name: "Nightly thali", price_paise: 10000 });
  await rest(c, "POST", "kitchen_staff", { kitchen_id: NIGHTLY_KITCHEN_ID, user_id: ids.kitchen });
  await rest(c, "POST", "riders", { user_id: ids.rider, name: "Nightly rider", online: true, lat: NIGHTLY_LAT, lng: NIGHTLY_LNG });
  if (ids.rider2) await rest(c, "POST", "riders", { user_id: ids.rider2, name: "Nightly rider two", online: true, lat: NIGHTLY_LAT, lng: NIGHTLY_LNG });
  await rest(c, "POST", "admins", { user_id: ids.admin });
}

/** Polls the order's real status until it is `want`. Throws with the last status when `timeoutMs` passes. No fixed sleeps. */
export async function waitForOrderStatus(c: Conn, orderId: string, want: string, o: { timeoutMs?: number; everyMs?: number } = {}): Promise<void> {
  assertDev(c.url, c.key);
  const end = Date.now() + (o.timeoutMs ?? 30_000);
  let last = "none";
  for (;;) {
    const res = await (c.fetch ?? fetch)(`${c.url}/rest/v1/orders?id=eq.${orderId}&select=status`, { headers: { apikey: c.key, authorization: `Bearer ${c.key}` } });
    last = (await res.json().catch(() => []))?.[0]?.status ?? "none";
    if (last === want) return;
    if (Date.now() >= end) throw new Error(`nightly: order ${orderId} is "${last}", wanted "${want}" in time`);
    await new Promise((r) => setTimeout(r, o.everyMs ?? 1000));
  }
}

/** The customer places the nightly order through the same edge function the app calls (`/functions/v1/orders`), with the customer's own session. The first try asks for 0; a price_changed answer gives the real total and the second try uses it. */
export async function placeNightlyOrder(c: Conn, customerJwt: string): Promise<string> {
  assertDev(c.url, c.key);
  const key = crypto.randomUUID();
  const send = async (expected: number) => {
    const res = await (c.fetch ?? fetch)(`${c.url}/functions/v1/orders`, { method: "POST", headers: { apikey: c.key, authorization: `Bearer ${customerJwt}`, "content-type": "application/json" },
      body: JSON.stringify({ kitchen_id: NIGHTLY_KITCHEN_ID, lines: [{ menu_item_id: NIGHTLY_DISH_ID, qty: 1, option_ids: [] }], address: { pin_code: NIGHTLY_PIN, text: "Nightly test address", lat: NIGHTLY_LAT + 0.002, lng: NIGHTLY_LNG + 0.002 }, idempotency_key: key, expected_to_pay_paise: expected }) });
    return { res, j: (await res.json().catch(() => null)) as any };
  };
  let r = await send(0);
  if (r.res.status === 409 && Number.isInteger(r.j?.quote?.to_pay_paise)) r = await send(r.j.quote.to_pay_paise);
  if (!r.j?.ok || !r.j.order?.id) throw new Error(`nightly: the order was refused (${r.res.status}) ${JSON.stringify(r.j).slice(0, 200)}`);
  return r.j.order.id;
}

/** How many rows of the nightly kitchen are left: kitchen, orders, order events. All zero after a clean run. */
export async function nightlyLeftovers(c: Conn): Promise<{ kitchens: number; orders: number; events: number }> {
  assertDev(c.url, c.key);
  const n = async (table: string, col: string) => {
    const res = await (c.fetch ?? fetch)(`${c.url}/rest/v1/${table}?${col}=eq.${NIGHTLY_KITCHEN_ID}&select=${col}`, { headers: { apikey: c.key, authorization: `Bearer ${c.key}` } });
    return ((await res.json().catch(() => [])) as unknown[]).length;
  };
  return { kitchens: await n("kitchens", "id"), orders: await n("orders", "kitchen_id"), events: await n("order_events", "kitchen_id") };
}

/** One step on an order through the app's own door (`/functions/v1/order-actions`) with the caller's own session. Returns the HTTP status and the answer, so a race test can read both. */
export async function actOnOrder(c: Conn, jwt: string, orderId: string, action: string, reason?: string): Promise<{ status: number; ok: boolean; error?: string }> {
  assertDev(c.url, c.key);
  const res = await (c.fetch ?? fetch)(`${c.url}/functions/v1/order-actions`, { method: "POST", headers: { apikey: c.key, authorization: `Bearer ${jwt}`, "content-type": "application/json" }, body: JSON.stringify({ order_id: orderId, action, ...(reason ? { reason } : {}) }) });
  const j: any = await res.json().catch(() => null);
  return { status: res.status, ok: j?.ok === true, error: j?.error };
}
