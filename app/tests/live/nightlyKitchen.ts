// Story 1864 layer (b1): the nightly run's own kitchen, made and removed through PostgREST with the dev service key. assertDev runs before every call.
import { assertDev, type Conn } from "./nightlyDev";

export const NIGHTLY_KITCHEN_ID = "00000000-0000-4000-8000-00000000d864";
export const NIGHTLY_DISH_ID = "00000000-0000-4000-8000-00000000d865";
export const NIGHTLY_PIN = "999864";   // no seeded kitchen serves this pin, so a real order can only reach this kitchen
// Port Blair: at least 1,600 km from every seeded kitchen (Hyderabad 1,672, Patna 1,747, Chhatarpur 2,025, Mumbai 2,287, Delhi 2,478). Dispatch ranks online riders by distance to the order's kitchen (dispatch_candidates), so a seeded rider is never nearer to this kitchen than the nightly rider (0 m), and the nightly rider is never nearer to a seeded kitchen than that kitchen's own riders.
export const NIGHTLY_LAT = 11.6234, NIGHTLY_LNG = 92.7265;
export type RoleIds = { kitchen: string; rider: string; admin: string };

const rest = async (c: Conn, method: string, path: string, body?: unknown) => {
  assertDev(c.url, c.key);
  const res = await (c.fetch ?? fetch)(`${c.url}/rest/v1/${path}`, { method, headers: { apikey: c.key, authorization: `Bearer ${c.key}`, "content-type": "application/json", prefer: "resolution=merge-duplicates,return=minimal" }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status >= 300) throw new Error(`nightly: ${method} ${path.split("?")[0]} failed (${res.status}) ${(await res.text()).slice(0, 200)}`);
};

// Tables with a kitchen_id foreign key that does not cascade (0001, 0008, 0011). order_events and decision_log also point at orders (order_id), so they go before orders.
export const CHILDREN = ["order_events", "decision_log", "run_log", "params", "feedback", "orders", "menu_items", "kitchen_staff"];

/** Deletes everything the nightly kitchen owns. Safe to run when nothing exists. Order: children first (foreign keys). */
export async function cleanupNightlyKitchen(c: Conn, ids?: RoleIds): Promise<void> {
  assertDev(c.url, c.key);
  const k = `eq.${NIGHTLY_KITCHEN_ID}`;
  for (const t of CHILDREN) await rest(c, "DELETE", `${t}?kitchen_id=${k}`);
  if (ids) {
    await rest(c, "DELETE", `riders?user_id=eq.${ids.rider}`);
    await rest(c, "DELETE", `admins?user_id=eq.${ids.admin}`);
  }
  await rest(c, "DELETE", `kitchens?id=${k}`);
}

/** Leftovers out, then one kitchen in the nightly pin with one dish, and the kitchen, rider and admin role rows. */
export async function seedNightlyKitchen(c: Conn, ids: RoleIds): Promise<void> {
  assertDev(c.url, c.key);
  await cleanupNightlyKitchen(c, ids);
  await rest(c, "POST", "kitchens", { id: NIGHTLY_KITCHEN_ID, name: "Nightly test kitchen", pin_codes: [NIGHTLY_PIN], lat: NIGHTLY_LAT, lng: NIGHTLY_LNG });
  await rest(c, "POST", "menu_items", { id: NIGHTLY_DISH_ID, kitchen_id: NIGHTLY_KITCHEN_ID, name: "Nightly thali", price_paise: 10000 });
  await rest(c, "POST", "kitchen_staff", { kitchen_id: NIGHTLY_KITCHEN_ID, user_id: ids.kitchen });
  await rest(c, "POST", "riders", { user_id: ids.rider, name: "Nightly rider", online: true, lat: NIGHTLY_LAT, lng: NIGHTLY_LNG });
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
