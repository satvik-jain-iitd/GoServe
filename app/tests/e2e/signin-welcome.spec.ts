// Story #1954 (S1 of epic #1953): the welcome shows the sign-in ways that are ready. Order email, Google, mobile; the last one shown is the filled one.
// A way that is off is not shown (never shown disabled). Only Google on: today's welcome. No scroll, overlap or cut button at seven sizes.
import { test, expect, type Page } from "@playwright/test";
import { setup } from "./helpers";

type Ways = { email: boolean; mobile: boolean; ready?: boolean };
async function open(page: Page, context: import("@playwright/test").BrowserContext, w: Ways, size = { width: 390, height: 844 }) {
  await page.setViewportSize(size);
  const net = await setup(context, page, [], { guest: true });
  net.state.emailLogin = w.email;
  net.state.otpLogin = w.mobile;
  net.state.otpReady = w.ready ?? true;
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: /Continue with Google/ })).toBeVisible();
  return net;
}
const ways = (page: Page) => page.locator(".ui-ways .ui-btn").evaluateAll((bs) => bs.map((b) => ({ name: b.textContent!.trim(), filled: !b.classList.contains("ghost") })));

test("W3 mobile on but no code can reach a number (not ready): mobile is not shown", async ({ page, context }) => {
  await open(page, context, { email: false, mobile: true, ready: false });
  await expect(page.getByRole("button", { name: "Continue with mobile" })).toHaveCount(0);
  await expect(page.locator(".ui-ways")).toHaveCount(0);   // only Google: today's welcome
});

test("W4 only Google on: today's welcome, one filled button and no stack", async ({ page, context }) => {
  await open(page, context, { email: false, mobile: false });
  await expect(page.locator(".ui-ways")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sign in to start" })).toBeVisible();
});
