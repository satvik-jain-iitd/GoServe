// Story 1594: Sign out of this phone ends this phone's push subscription and removes its row before the local sign-out; a failure never blocks the sign-out. Shared cases: Chromium (sign-out-push.spec.ts) and WebKit (sign-out-push.webkit.spec.ts).
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { placeAt, setup, stubPushOn } from "./helpers";

async function signOut(page: Page, context: BrowserContext, opts: { failUnsubscribe?: boolean } = {}) {
  await stubPushOn(context, opts);
  const net = await setup(context, page, [], { pin: null });
  await page.goto("/customer/");
  await page.evaluate((p) => { localStorage.setItem("gs-pin", p.pin); localStorage.setItem("gs-place", JSON.stringify(p)); }, placeAt("110016"));   // story 1994: a postal code alone is dropped at load
  await page.reload();
  await page.getByRole("button", { name: /^You: / }).click();
  await page.getByRole("button", { name: "Sign out of this phone" }).click();
  const sheet = page.getByRole("dialog", { name: "Sign out of this phone?" });
  const unsubscribed = () => page.evaluate(() => Number(sessionStorage.getItem("unsub") ?? 0));
  const nav = page.waitForNavigation();   // the page reloads at the end of the sign-out
  await sheet.getByRole("button", { name: "Sign out", exact: true }).click();
  return { gone: () => net.calls.rpc.filter((c) => c.name === "device_forget_v1").map((c) => c.body), nav, unsubscribed };
}

export function signOutPush() {
  test("with alerts on, Sign out of this phone removes the push row and ends the browser subscription before the reload", async ({ page, context }) => {
    const { gone, nav, unsubscribed } = await signOut(page, context);
    await nav;
    expect(await unsubscribed()).toBe(1);
    expect(gone()).toContainEqual({ p_address: "https://push.example/abc", p_app: "customer" });
    expect(await page.evaluate(() => localStorage.getItem("gs-pin"))).toBeNull();
  });

  test("a browser that fails to unsubscribe still signs out", async ({ page, context }) => {
    const { nav } = await signOut(page, context, { failUnsubscribe: true });
    await nav;
    expect(await page.evaluate(() => localStorage.getItem("gs-pin"))).toBeNull();
  });
}
