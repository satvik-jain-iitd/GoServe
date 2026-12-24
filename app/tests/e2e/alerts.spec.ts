// Story #554: Order alerts on You (boards U1 and U2). The browser's push is stubbed; the network is answered by the test.
// One way for a browser and for a phone wrapper (Android or iOS) that hands over a device token: device_save_v1, for the customer app.
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { setup, scan as axeScan } from "./helpers";

async function stubWebPush(context: BrowserContext) {
  await context.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = async () => "granted";
    const fake = { pushManager: { subscribe: async () => ({ toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "PKEY", auth: "AKEY" } }) }) } };
    Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(fake), configurable: true });
    (window as unknown as { PushManager: unknown }).PushManager = function () {};
  });
}
type Net = Awaited<ReturnType<typeof setup>>;
const saves = (net: Net) => net.calls.rpc.filter((c) => c.name === "device_save_v1").map((c) => c.body.p);
const toYou = async (page: Page) => { await page.goto("/customer/"); await page.getByRole("button", { name: "You" }).click(); };

test("S1 the row says Tap to turn on, a tap saves the web push and the row says On for this phone", async ({ page, context }) => {
  await stubWebPush(context);
  const net = await setup(context, page);
  await toYou(page);
  const row = page.getByRole("switch", { name: /Order alerts/ });
  await expect(page.getByText("Tap to turn on")).toHaveCount(0);   // story #1044: the switch is the control, no line tells how to use it
  await expect(row).not.toBeChecked();
  await row.click();
  await expect.poll(() => saves(net).length).toBe(1);
  expect(saves(net)[0]).toMatchObject({ app: "customer", kind: "web", address: "https://push.example/abc", p256dh: "PKEY", auth: "AKEY" });
  await expect(page.getByText("On for this phone")).toBeVisible();
  await expect(row).toBeChecked();
});

test("S2 a phone wrapper that hands over a device token is registered with its platform", async ({ page, context }) => {
  await stubWebPush(context);
  await context.addInitScript(() => { (window as unknown as { GoServeNative: unknown }).GoServeNative = { platform: "android", pushToken: async () => "tok-a" }; });
  const net = await setup(context, page);
  await toYou(page);
  await page.getByRole("switch", { name: /Order alerts/ }).click();
  await expect.poll(() => saves(net).length).toBe(1);
  expect(saves(net)[0]).toEqual({ app: "customer", kind: "android", address: "tok-a" });
  await expect(page.getByText("On for this phone")).toBeVisible();
});

test("S2b a phone app with a token but notifications blocked: alerts stay off, nothing is registered, the web subscription is kept (story 1846, review of the train)", async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = async () => "denied";   // the Android popup answered no, or the permission is blocked
    const w = window as unknown as { __unsubscribed: number; GoServeNative: unknown; PushManager: unknown };
    w.__unsubscribed = 0;
    const sub = { endpoint: "https://push.example/abc", unsubscribe: async () => { w.__unsubscribed++; return true; }, toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "PKEY", auth: "AKEY" } }) };
    const fake = { pushManager: { getSubscription: async () => sub, subscribe: async () => sub } };
    Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(fake), configurable: true });
    w.PushManager = function () {};
    w.GoServeNative = { platform: "android", pushToken: async () => "tok-a" };
  });
  const net = await setup(context, page);
  await toYou(page);
  await page.getByRole("switch", { name: /Order alerts/ }).click();
  await expect(page.getByRole("switch", { name: /Order alerts/ })).not.toBeChecked();
  expect(saves(net)).toHaveLength(0);   // no token is registered for a phone that cannot show anything
  expect(await page.evaluate(() => (window as unknown as { __unsubscribed: number }).__unsubscribed)).toBe(0);   // the web subscription that worked is kept
});

test("S3 when the device cannot be registered the row says so and stays off", async ({ page, context }) => {
  await stubWebPush(context);
  await context.addInitScript(() => { (window as unknown as { GoServeNative: unknown }).GoServeNative = { platform: "ios", pushToken: async () => "tok-i" }; });
  const net = await setup(context, page);
  net.state.phoneSaved = { ok: false, error: "invalid_request" };
  await toYou(page);
  await page.getByRole("switch", { name: /Order alerts/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Could not turn alerts on. Try again in a minute." })).toBeVisible();
  await expect(page.getByRole("switch", { name: /Order alerts/ })).not.toBeChecked();
});

test("S4 blocked in the phone settings: the switch is off and locked, with the line on how to unblock (board U4)", async ({ page, context }) => {
  await context.addInitScript(() => { Object.defineProperty(Notification, "permission", { get: () => "denied", configurable: true }); });
  await setup(context, page);
  await toYou(page);
  await expect(page.getByText("Blocked for GoServe. Allow notifications for GoServe in settings, then come back.")).toBeVisible();
  const row = page.getByRole("switch", { name: /Order alerts/ });
  await expect(row).not.toBeChecked();
  await expect(row).toBeDisabled();
});

// Story #609 (boards U1, U3): alerts already allowed on this phone; the switch can be turned off and on again.
async function stubGranted(context: BrowserContext) {
  await context.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "granted", configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = async () => { (window as unknown as { __asked: boolean }).__asked = true; return "granted"; };
    const w = window as unknown as { __unsubscribed: number };
    w.__unsubscribed = 0;
    const sub = { endpoint: "https://push.example/abc", unsubscribe: async () => { w.__unsubscribed++; return true; }, toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "PKEY", auth: "AKEY" } }) };
    const fake = { pushManager: { getSubscription: async () => sub, subscribe: async () => sub } };
    Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(fake), configurable: true });
    (window as unknown as { PushManager: unknown }).PushManager = function () {};
  });
}

test("S5 alerts on can be turned off: the server row goes, the phone unsubscribes, the row says Off for this phone; on again needs no prompt (U3)", async ({ page, context }) => {
  await stubGranted(context);
  const net = await setup(context, page);
  const gone = () => net.calls.rpc.filter((c) => c.name === "device_forget_v1").map((c) => c.body);
  await toYou(page);
  const row = page.getByRole("switch", { name: /Order alerts/ });
  await expect(page.getByText("On for this phone")).toBeVisible();
  await expect(row).toBeChecked();
  await expect(row).toBeEnabled();
  await row.click();
  await expect(page.getByText("Off for this phone", { exact: true })).toBeVisible();
  await expect(row).not.toBeChecked();
  await expect(row).toBeEnabled();
  expect(gone()).toEqual([{ p_address: "https://push.example/abc", p_app: "customer" }]);
  expect(await page.evaluate(() => (window as unknown as { __unsubscribed: number }).__unsubscribed)).toBe(1);
  const before = saves(net).length;
  await page.reload();
  await page.getByRole("button", { name: "You" }).click();
  await expect(page.getByText("Off for this phone", { exact: true })).toBeVisible();   // remembered
  expect(saves(net)).toHaveLength(before);                                                     // and the start-up re-save did not bring it back
  await page.getByRole("switch", { name: /Order alerts/ }).click();
  await expect(page.getByText("On for this phone")).toBeVisible();
  await expect.poll(() => saves(net).length).toBe(before + 1);
  expect(await page.evaluate(() => (window as unknown as { __asked?: boolean }).__asked ?? false)).toBe(false);
});

for (const t of ["day", "night"] as const) {
  test(`S5 You with alerts off and on has no serious contrast or role violation in ${t}`, async ({ page, context }) => {
    await context.addInitScript((v) => localStorage.setItem("gs-theme", v), t);
    await stubWebPush(context);
    await setup(context, page);
    await toYou(page);
    expect(await axeScan(page)).toEqual([]);
    await page.getByRole("switch", { name: /Order alerts/ }).click();
    await expect(page.getByText("On for this phone")).toBeVisible();
    expect(await axeScan(page)).toEqual([]);
  });
}
