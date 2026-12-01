// Story 1864 layer (b1b): the nightly four-role journey on the DEV app. Customer places, kitchen accepts and readies, rider picks up and delivers, admin sees it in Today.
// Every role waits on the order's real status (waitForOrderStatus, a time limit, no sleeps). Cleanup runs even when a step fails and again at the start of the next run.
// Dev only: assertDev refuses any other project before a call. Needs SUPABASE_GOSERVE_DEV_URL and SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY; skipped without them.
import { test, expect, type Browser, type BrowserContext } from "@playwright/test";
import { DEV_REF, cleanupNightlyUsers, signInAs, type Conn, type Session } from "./nightlyDev";
import { cleanupNightlyKitchen, nightlyLeftovers, placeNightlyOrder, seedNightlyKitchen, waitForOrderStatus, NIGHTLY_LAT, NIGHTLY_LNG } from "./nightlyKitchen";

const conn: Conn = { url: process.env.SUPABASE_GOSERVE_DEV_URL ?? "", key: process.env.SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY ?? "" };
const APP = process.env.LIVE_URL ?? "https://goserve-app-dev.vercel.app";
const asSession = (s: Session) => JSON.stringify({ access_token: s.accessToken, refresh_token: s.refreshToken, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: s.userId, email: s.email, aud: "authenticated", role: "authenticated" } });

test.skip(!conn.url || !conn.key, "no dev connection in the environment");
test.describe.configure({ timeout: 180_000 });

test("nightly: customer, kitchen, rider and admin carry one order to delivered", async ({ browser }) => {
  const contexts: BrowserContext[] = [];
  const page = async (b: Browser, s: Session, path: string, drop = false) => {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, geolocation: { latitude: NIGHTLY_LAT + (drop ? 0.002 : 0), longitude: NIGHTLY_LNG + (drop ? 0.002 : 0) }, permissions: ["geolocation"] });   // the rider stands at the drop point, so the app offers Arriving (not the far question)
    contexts.push(ctx);
    await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [`sb-${DEV_REF}-auth-token`, asSession(s)]);
    const p = await ctx.newPage();
    await p.goto(APP + path);
    return p;
  };
  const ids = { kitchen: "", rider: "", admin: "" };
  try {
    const customer = await signInAs("customer", conn), kitchen = await signInAs("kitchen", conn), rider = await signInAs("rider", conn), admin = await signInAs("admin", conn);
    Object.assign(ids, { kitchen: kitchen.userId, rider: rider.userId, admin: admin.userId });
    await seedNightlyKitchen(conn, ids);   // leftovers of a crashed run go first
    const orderId = await placeNightlyOrder(conn, customer.accessToken);
    const short = orderId.slice(0, 8);
    const kp = await page(browser, kitchen, "/kitchen/"), rp = await page(browser, rider, "/rider/", true), ap = await page(browser, admin, "/admin/");

    await kp.getByText(new RegExp(short, "i")).first().click();
    await kp.getByRole("button", { name: /Accept/ }).first().click();
    await waitForOrderStatus(conn, orderId, "accepted", { timeoutMs: 20_000 });
    await kp.getByRole("button", { name: /^Start/ }).first().click();
    await waitForOrderStatus(conn, orderId, "preparing", { timeoutMs: 20_000 });
    await kp.getByRole("button", { name: /^Ready/ }).first().click();
    await waitForOrderStatus(conn, orderId, "ready", { timeoutMs: 20_000 });

    await rp.getByRole("button", { name: new RegExp(`^Pick up ${short}`) }).click({ timeout: 60_000 });   // dispatch hands the order to the nightly rider
    await waitForOrderStatus(conn, orderId, "out_for_delivery", { timeoutMs: 20_000 });
    await rp.getByRole("button", { name: new RegExp(`^Arriving ${short}`) }).click({ timeout: 30_000 });   // saved on the server, then the door step shows Collect (a cash order)
    await rp.getByRole("button", { name: "Collect", exact: true }).click({ timeout: 20_000 });
    await rp.getByRole("button", { name: "Took cash" }).click({ timeout: 20_000 });
    await waitForOrderStatus(conn, orderId, "delivered", { timeoutMs: 30_000 });

    await expect(ap.getByText(new RegExp(short, "i")).first()).toBeVisible({ timeout: 30_000 });   // the admin sees it in Today
  } finally {
    for (const c of contexts) await c.close().catch(() => undefined);
    await cleanupNightlyKitchen(conn, ids.kitchen ? ids : undefined).catch((e) => { throw new Error(`nightly cleanup failed: ${e}`); });
    await cleanupNightlyUsers(conn);
    expect(await nightlyLeftovers(conn), "the run leaves no row of the nightly kitchen").toEqual({ kitchens: 0, orders: 0, events: 0 });
  }
});
