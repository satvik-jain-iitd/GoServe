// Story 1864 layer (b2): the first race. The customer cancels in the same moment the kitchen accepts. The order must end in one state that both screens show.
// Both requests go through the app's own door (/functions/v1/order-actions) with each person's own session, started together. Dev only (assertDev); cleanup always runs.
// Note: "exactly one of the two wins" is not literally true. Cancel is allowed after Accept (until cooking starts), so two orders of events are legal:
//   (a) cancel first: accept is refused (409 illegal_step), cancel answers ok, the order is cancelled;
//   (b) accept first, then cancel: both answer ok, the order is cancelled.
// What must never happen: both refused, an order that ends accepted although the customer was told it is cancelled, or two screens that disagree.
import { test, expect, type Browser } from "@playwright/test";
import { DEV_REF, cleanupNightlyUsers, signInAs, type Conn, type Session } from "./nightlyDev";
import { NIGHTLY_PIN, actOnOrder, cleanupNightlyKitchen, nightlyLeftovers, placeNightlyOrder, seedNightlyKitchen } from "./nightlyKitchen";

const conn: Conn = { url: process.env.SUPABASE_GOSERVE_DEV_URL ?? "", key: process.env.SUPABASE_GOSERVE_DEV_SERVICE_ROLE_KEY ?? "" };
const APP = process.env.LIVE_URL ?? "https://goserve-app-dev.vercel.app";
test.skip(!conn.url || !conn.key, "no dev connection in the environment");
test.describe.configure({ timeout: 120_000 });

const asSession = (s: Session) => JSON.stringify({ access_token: s.accessToken, refresh_token: s.refreshToken, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: s.userId, email: s.email, aud: "authenticated", role: "authenticated" } });

/** The words on a role's screen, read after the race. `loaded` is a word that shows once the page has its data. */
const screenText = async (b: Browser, s: Session, path: string, loaded: RegExp, history = false) => {
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 } });
  try {
    await ctx.addInitScript(([k, v, pin]) => { localStorage.setItem(k, v); localStorage.setItem("gs-pin", pin); }, [`sb-${DEV_REF}-auth-token`, asSession(s), NIGHTLY_PIN]);   // the pin is an argument: the page cannot see this file's variables
    const p = await ctx.newPage();
    await p.goto(APP + path);
    if (history) {   // the customer's list of orders: wait for the menu to load, then open History
      await p.getByText("Nightly thali").first().waitFor({ timeout: 30_000 });
      await p.getByText("History", { exact: true }).first().click({ timeout: 30_000 });
    }
    await p.getByText(loaded).first().waitFor({ timeout: 30_000 });
    return (await p.locator("body").innerText()).replace(/\s+/g, " ");
  } finally { await ctx.close(); }
};

const statusOf = async (orderId: string) => {
  const res = await fetch(`${conn.url}/rest/v1/orders?id=eq.${orderId}&select=status`, { headers: { apikey: conn.key, authorization: `Bearer ${conn.key}` } });
  return ((await res.json()) as { status: string }[])[0]?.status;
};

test("nightly race 1: cancel and accept in the same moment, one final state on both screens", async ({ browser }) => {
  const ids = { kitchen: "", rider: "", admin: "" };
  try {
    const customer = await signInAs("customer", conn), kitchen = await signInAs("kitchen", conn), rider = await signInAs("rider", conn), admin = await signInAs("admin", conn);
    Object.assign(ids, { kitchen: kitchen.userId, rider: rider.userId, admin: admin.userId });
    await seedNightlyKitchen(conn, ids);
    const orderId = await placeNightlyOrder(conn, customer.accessToken);
    const short = orderId.slice(0, 8);
    const [accept, cancel] = await Promise.all([
      actOnOrder(conn, kitchen.accessToken, orderId, "accept"),
      actOnOrder(conn, customer.accessToken, orderId, "cancel", "Changed my mind"),
    ]);
    const final = await statusOf(orderId);
    console.log("race 1:", JSON.stringify({ accept, cancel, final }));
    expect([accept.ok, cancel.ok], `at least one of accept and cancel is taken: ${JSON.stringify({ accept, cancel })}`).toContain(true);
    if (!accept.ok) expect(accept.error).toBe("illegal_step");
    expect(final, "the last step that answered ok decides the final state").toBe(cancel.ok ? "cancelled" : "accepted");

    // Both screens tell the same story. Cancelled: the customer's History says Cancelled and the kitchen has no ticket for the order. Accepted: the customer does not say Cancelled and the kitchen holds the ticket.
    const mine = await screenText(browser, customer, "/customer/", /Cancelled|Declined|Accepted|Cooking|Placed|Delivered/i, true);
    const theirs = await screenText(browser, kitchen, "/kitchen/", /Open ·|Closed ·/);   // the kitchen page has loaded (a cancelled ticket is not on it)
    console.log("customer screen:", mine.slice(0, 160), "| kitchen screen:", theirs.slice(0, 160));
    if (final === "cancelled") { expect(mine).toMatch(/Cancelled/i); expect(theirs).not.toContain(short); }
    else { expect(mine).not.toMatch(/Cancelled/i); expect(theirs).toContain(short); }
  } finally {
    // each cleanup in its own try, so a failing kitchen cleanup cannot skip the users cleanup (qa, 2 Dec)
    const errors: unknown[] = [];
    await cleanupNightlyKitchen(conn, ids.kitchen ? ids : undefined).catch((e) => errors.push(e));
    await cleanupNightlyUsers(conn).catch((e) => errors.push(e));
    if (errors.length) throw new Error(`nightly cleanup failed: ${errors.join(" | ")}`);
    expect(await nightlyLeftovers(conn), "the run leaves no row of the nightly kitchen").toEqual({ kitchens: 0, orders: 0, events: 0 });
  }
});
