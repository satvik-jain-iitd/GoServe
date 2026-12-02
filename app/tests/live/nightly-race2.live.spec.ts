// Story 1864 layer (b2b): the second race. Two riders are online. The database gives a ready order to ONE of them (dispatch); a rider does not "accept" an order in this app.
// Both riders then try to pick it up at the same moment. Only the assigned rider may; the other is refused (403 not_allowed) and sees no delivery. Dev only; cleanup always runs.
import { test, expect, type Browser } from "@playwright/test";
import { DEV_REF, cleanupNightlyUsers, signInAs, type Conn, type Session } from "./nightlyDev";
import { actOnOrder, cleanupNightlyKitchen, nightlyLeftovers, placeNightlyOrder, seedNightlyKitchen, waitForOrderStatus } from "./nightlyKitchen";

const conn: Conn = { url: process.env.SUPABASE_GOSERVE_DEV_URL ?? "", key: process.env.SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY ?? "" };
const APP = process.env.LIVE_URL ?? "https://goserve-app-dev.vercel.app";
test.skip(!conn.url || !conn.key, "no dev connection in the environment");
test.describe.configure({ timeout: 150_000 });

const asSession = (s: Session) => JSON.stringify({ access_token: s.accessToken, refresh_token: s.refreshToken, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: s.userId, email: s.email, aud: "authenticated", role: "authenticated" } });
const rows = async (path: string) => (await (await fetch(`${conn.url}/rest/v1/${path}`, { headers: { apikey: conn.key, authorization: `Bearer ${conn.key}` } })).json()) as any[];

/** The words on a rider's screen once it has loaded. */
const riderScreen = async (b: Browser, s: Session) => {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 } });
  try {
    await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [`sb-${DEV_REF}-auth-token`, asSession(s)]);
    const p = await ctx.newPage();
    await p.goto(APP + "/rider/");
    await p.getByText(/Waiting for a delivery|On the way|Arriving|Delivery/).first().waitFor({ timeout: 30_000 });
    await p.waitForTimeout(2_000);   // the list is read once more after the first paint; a screen with a job must have it by now
    return (await p.locator("body").innerText()).replace(/\s+/g, " ");
  } finally { await ctx.close(); }
};

test("nightly race 2: two riders pick up one order at the same moment, only the assigned one gets it", async ({ browser }) => {
  const ids = { kitchen: "", rider: "", rider2: "", admin: "" };
  try {
    const customer = await signInAs("customer", conn), kitchen = await signInAs("kitchen", conn), r1 = await signInAs("rider", conn), r2 = await signInAs("rider2", conn), admin = await signInAs("admin", conn);
    Object.assign(ids, { kitchen: kitchen.userId, rider: r1.userId, rider2: r2.userId, admin: admin.userId });
    await seedNightlyKitchen(conn, ids);
    const orderId = await placeNightlyOrder(conn, customer.accessToken);
    for (const [step, status] of [["accept", "accepted"], ["prepare", "preparing"], ["ready", "ready"]] as const) {
      expect((await actOnOrder(conn, kitchen.accessToken, orderId, step)).ok, step).toBe(true);
      await waitForOrderStatus(conn, orderId, status, { timeoutMs: 20_000 });
    }
    // dispatch gives the ready order to one rider by itself; wait for it (a time limit, no fixed sleep)
    const end = Date.now() + 60_000;
    let assigned: string | null = null;
    while (!assigned && Date.now() < end) { assigned = (await rows(`orders?id=eq.${orderId}&select=rider_id`))[0]?.rider_id ?? null; if (!assigned) await new Promise((r) => setTimeout(r, 1000)); }
    expect(assigned, "dispatch assigned a rider").not.toBeNull();
    // dispatch asked again, twice at once (a retry, a second tick): the rider on the order must not change and no second assigned event may appear
    await Promise.all([1, 2].map(() => fetch(`${conn.url}/rest/v1/rpc/dispatch_order_v2`, { method: "POST", headers: { apikey: conn.key, authorization: `Bearer ${conn.key}`, "content-type": "application/json" }, body: JSON.stringify({ p_order: orderId }) })));
    expect((await rows(`orders?id=eq.${orderId}&select=rider_id`))[0].rider_id, "a second dispatch keeps the same rider").toBe(assigned);
    const winner = assigned === r1.userId ? r1 : r2, loser = winner === r1 ? r2 : r1;

    const [a, b] = await Promise.all([actOnOrder(conn, r1.accessToken, orderId, "pickup"), actOnOrder(conn, r2.accessToken, orderId, "pickup")]);
    const [won, lost] = winner === r1 ? [a, b] : [b, a];
    console.log("race 2:", JSON.stringify({ assigned: assigned === r1.userId ? "rider" : "rider2", rider: a, rider2: b }));
    expect(won.ok, "the assigned rider picks it up").toBe(true);
    expect(lost.ok, "the other rider is refused").toBe(false);
    expect(lost.error).toBe("not_allowed");
    await waitForOrderStatus(conn, orderId, "out_for_delivery", { timeoutMs: 20_000 });
    const events = (await rows(`order_events?order_id=eq.${orderId}&select=event`)).map((e) => e.event);
    expect(events.filter((e) => e === "order.assigned"), "assigned once").toHaveLength(1);
    expect(events.filter((e) => e === "order.picked_up"), "picked up once").toHaveLength(1);
    expect((await rows(`orders?id=eq.${orderId}&select=rider_id`))[0].rider_id, "the rider on the order did not change").toBe(winner.userId);

    // the screens: the winner has the delivery, the other rider sees none
    const winnerText = await riderScreen(browser, winner), loserText = await riderScreen(browser, loser);
    console.log("winner screen:", winnerText.slice(0, 120), "| other screen:", loserText.slice(0, 120));
    expect(winnerText).toContain(orderId.slice(0, 8));
    expect(loserText).not.toContain(orderId.slice(0, 8));
  } finally {
    const errors: unknown[] = [];   // each cleanup in its own try, so one failing cannot skip the other
    await cleanupNightlyKitchen(conn, ids.kitchen ? ids : undefined).catch((e) => errors.push(e));
    await cleanupNightlyUsers(conn).catch((e) => errors.push(e));
    if (errors.length) throw new Error(`nightly cleanup failed: ${errors.join(" | ")}`);
    expect(await nightlyLeftovers(conn), "the run leaves no row of the nightly kitchen").toEqual({ kitchens: 0, orders: 0, events: 0 });
  }
});
