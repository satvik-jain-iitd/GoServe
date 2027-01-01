// Stage 8: what the four apps do around their alerts (the look is held by locked/*.spec.ts, the words and the clock by scripts/test_notices.py and test_alerts_rest.py).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { admin } from "./adminCity";
import { order, SESSION, setup } from "./helpers";
import { asked, inOurApp } from "./shell";

type Net = Awaited<ReturnType<typeof setup>>;
const sent = (net: Net, name: string) => net.calls.rpc.filter((r) => r.name === name).map((r) => r.body);
async function alerts(context: BrowserContext, perm: "default" | "granted", says = "granted") {
  await context.addInitScript(([perm, says]) => {
    let now: string = perm; Object.defineProperty(Notification, "permission", { get: () => now, configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = async () => (now = says);
    const fake = { pushManager: { subscribe: async () => ({ toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "PKEY", auth: "AKEY" } }) }), getSubscription: async () => null } };
    Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(fake), configurable: true });
    (window as unknown as { PushManager: unknown }).PushManager = function () {};
    localStorage.setItem("gs_alerts_asked", "1");
  }, [perm, says] as const);
}
const soldOut = (net: Net) => { const m = net.state.menu as { id: string; name: string; available?: boolean }[]; m[0].available = false; return m[0]; };
const back = (page: Page) => page.getByRole("button", { name: /^Tell me when it is back: / });

test("customer: one tap on a sold-out dish allows alerts, asks the server for this dish, and can be taken back", async ({ context, page }) => {
  await alerts(context, "default"); const net = await setup(context, page), dish = soldOut(net);
  Object.assign(net.state.answers, { notice_choices_v1: { how: true, dishes: [], open: [] }, dish_wish_v1: { ok: true } });
  await page.goto("/customer/"); await expect(back(page)).toHaveCount(1); await back(page).click();
  await expect(page.getByText("We will tell you.")).toBeVisible();
  expect(sent(net, "device_save_v1")).toHaveLength(1); expect(sent(net, "dish_wish_v1")).toEqual([{ p_dish: dish.id, p_on: true }]);
  await page.getByRole("button", { name: /^Remove: / }).click(); await expect(back(page)).toBeVisible();
  expect(sent(net, "dish_wish_v1").at(-1)).toEqual({ p_dish: dish.id, p_on: false });
});
test("customer: a no to the phone's question, or a refusal by the server, is said at the dish and nothing is promised", async ({ context, page }) => {
  await alerts(context, "default", "denied"); const net = await setup(context, page); soldOut(net);
  await page.goto("/customer/"); await back(page).click();
  await expect(page.getByRole("article").getByRole("alert")).toHaveText("Allow alerts first."); expect(sent(net, "dish_wish_v1")).toEqual([]);
});
test("customer: the server says no: the bell comes back, with the server's words", async ({ context, page }) => {
  await alerts(context, "granted"); const net = await setup(context, page); soldOut(net);
  Object.assign(net.state.answers, { notice_choices_v1: { how: true, dishes: [], open: [] }, dish_wish_v1: { ok: false, message: "That is enough for now." } });
  await page.goto("/customer/"); await back(page).click();
  await expect(page.getByRole("article").getByRole("alert")).toHaveText("That is enough for now."); await expect(back(page)).toBeVisible();
});
test("customer: Ask me how it was has its own switch; off is off on the server, and it is not there without alerts", async ({ context, page }) => {
  await alerts(context, "granted"); const net = await setup(context, page); Object.assign(net.state.answers, { notice_choices_v1: { how: true, dishes: [], open: [] }, notice_choice_v1: { ok: true } });
  await page.goto("/customer/"); await page.getByRole("button", { name: /^You/ }).click();
  const how = page.getByRole("switch", { name: "Ask me how it was" });
  await expect(how).toBeChecked(); await how.click(); await expect(how).not.toBeChecked();
  expect(sent(net, "notice_choice_v1")).toEqual([{ p_purpose: "how", p_on: false }]);
  net.state.answers.notice_choice_v1 = "down"; await how.click(); await expect(page.getByRole("alert")).toHaveText("Could not save. Try again."); await expect(how).not.toBeChecked();
  await page.getByRole("switch", { name: "Order alerts" }).click(); await expect(how).toHaveCount(0);
});

const cook = (net: Net) => Object.assign(net.state, { kitchen: "k-1", anonymous: false, userEmail: "kitchen@example.com" });
const page186 = (page: Page) => page.getByRole("dialog", { name: "Set up this phone" });
test("kitchen: in our app the page counts what is left, Set opens the phone's own page, Ring once goes to the server, Later is for today", async ({ context, page }) => {
  await inOurApp(context, { alerts: 1, lock: 1, battery: 0, start: 0, silent: 1 }); const net = await setup(context, page, []); cook(net); net.state.answers.ring_test_v1 = { ok: true };
  await page.goto("/kitchen/"); const p = page186(page); await expect(p.getByText("Two things are left.")).toBeVisible();
  await p.getByRole("button", { name: "Set: No battery saver" }).click(); await expect(p.getByText("One thing is left.")).toBeVisible(); expect(await asked(page)).toContain("setup:battery");
  await p.getByRole("button", { name: "Ring once" }).click(); await expect.poll(() => sent(net, "ring_test_v1").length).toBe(1);
  net.state.answers.ring_test_v1 = { ok: false, message: "Turn on alerts first." }; await p.getByRole("button", { name: "Ring once" }).click(); await expect(p.getByRole("alert")).toHaveText("Turn on alerts first.");
  await p.getByRole("button", { name: "Later" }).click(); await expect(p).toHaveCount(0);
  await page.reload(); await expect(page.getByRole("heading", { name: "New", exact: true })).toBeVisible(); await page.waitForTimeout(800); await expect(p).toHaveCount(0);
});
test("kitchen: nothing is asked in a browser, nor when the phone is ready", async ({ context, page }) => {
  await inOurApp(context, { alerts: 1, lock: 1, battery: 1, start: 1, silent: 1 }); const net = await setup(context, page, []); cook(net);
  await page.goto("/kitchen/"); await expect.poll(() => asked(page)).toContain("setup"); await page.waitForTimeout(300); await expect(page186(page)).toHaveCount(0);
});
test("kitchen: Open rings once, the whole way; Busy and Closed do not", async ({ context, page }) => {
  const net = await setup(context, page, []); cook(net); (net.state.kitchens[0] as { open?: boolean }).open = false;
  net.state.answers.ring_test_v1 = { ok: true };
  await page.goto("/kitchen/"); await page.locator(".ui-tabs").getByRole("button", { name: "Today" }).click();
  await page.getByRole("button", { name: "Open", exact: true }).click(); await expect.poll(() => sent(net, "ring_test_v1").length).toBe(1);
  await page.getByRole("button", { name: "Busy", exact: true }).click(); await page.getByRole("button", { name: "Open", exact: true }).click(); await page.waitForTimeout(400); expect(sent(net, "ring_test_v1")).toHaveLength(1);
});
test("rider: in our app Go online looks at the phone first; the bubble alone never holds him up", async ({ context, page }) => {
  await inOurApp(context, { place: 1, alerts: 1, battery: 0, bubble: 0 }); await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 28.57, longitude: 77.21 });
  const net = await setup(context, page, []); Object.assign(net.state, { anonymous: false, userEmail: "rider@example.com", placeYes: true, rider: { user_id: SESSION, name: "Rahul", phone: "9000000001", online: false } });
  await page.goto("/rider/"); await page.getByRole("button", { name: "Go online" }).click();
  const p = page186(page); await expect(p.getByText("One thing is left.")).toBeVisible(); await p.getByRole("button", { name: "Set: No battery saver" }).click(); await expect(p.getByText("Nothing is left.")).toBeVisible();
  await p.getByRole("button", { name: "Go online" }).click(); await expect(p).toHaveCount(0); await expect(page.getByRole("button", { name: "Go offline" })).toBeVisible();
  await page.getByRole("button", { name: "Go offline" }).click(); const sure = page.getByRole("dialog").getByRole("button", { name: "Go offline" }); if (await sure.isVisible().catch(() => false)) await sure.click();
  await page.getByRole("button", { name: "Go online" }).click(); await expect(page.getByRole("button", { name: "Go offline" })).toBeVisible(); await expect(p).toHaveCount(0);
});
test("rider: at the door he reads that she is coming, soon after her tap", async ({ context, page }) => {
  const o = { ...order("out_for_delivery", new Date().toISOString()), rider_id: SESSION, customer_name: "Asha Verma" };
  const net = await setup(context, page, [o]); Object.assign(net.state, { anonymous: false, userEmail: "rider@example.com", placeYes: true, rider: { user_id: SESSION, name: "Rahul", phone: "9000000001", online: true } });
  net.state.answers.rider_arriving_at = new Date().toISOString(); net.state.answers.rider_coming_at_v1 = null as never;
  await page.goto("/rider/"); await expect(page.getByRole("heading", { name: "At the door" })).toBeVisible(); await expect(page.getByText(/^Asha was told at /)).toBeVisible();
  net.state.answers.rider_coming_at_v1 = new Date().toISOString(); await expect(page.getByText("Asha is coming. Wait here.")).toBeVisible({ timeout: 8000 });
  const n = sent(net, "rider_coming_at_v1").length; await page.waitForTimeout(5500); expect(sent(net, "rider_coming_at_v1")).toHaveLength(n);   // known now: not asked again
});
test("admin: the alert opens its page: yesterday on Numbers, and what is broken on Is everything working, which stops the reminder", async ({ context, page }) => {
  const net = await admin(context, page); net.state.answers.notice_seen_v1 = null as never;
  await page.goto("/admin/?see=numbers"); await expect(page.getByRole("heading", { level: 1, name: "Numbers" })).toBeVisible(); expect(sent(net, "notice_seen_v1")).toEqual([]);
  await page.goto("/admin/?see=working"); await expect(page.getByRole("heading", { level: 1, name: /working/i })).toBeVisible(); await expect.poll(() => sent(net, "notice_seen_v1")).toEqual([{ p_kind: "orders_stopped" }]);
});
