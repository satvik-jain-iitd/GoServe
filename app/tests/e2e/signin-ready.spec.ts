// Epic #1953, found on the emulator against dev (6 Dec 2026): a slow or failed /otp/ready hid the mobile way for the whole visit (rule 20, a bad network).
// The app asks once more inside the first wait. A late answer is used only when the page comes back to the front, so no button moves while the
// person is looking (rule 23). Gap, said in the PR: a cold start slower than 4 s keeps the mobile way hidden until the page is hidden and shown again.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup } from "./helpers";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
type Answer = { status: number; delayMs?: number };

async function open(page: Page, context: BrowserContext, answers: Answer[]) {
  await page.setViewportSize({ width: 390, height: 844 });
  const net = await setup(context, page, [], { guest: true });
  net.state.emailLogin = true;
  net.state.otpLogin = true;
  net.state.googleLogin = true;
  const asked: number[] = [];
  await page.route("https://test.supabase.co/functions/v1/otp/ready", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const a = answers[Math.min(asked.length, answers.length - 1)];
    asked.push(Date.now());
    if (a.delayMs) await new Promise((d) => setTimeout(d, a.delayMs));
    return route.fulfill({ status: a.status, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify(a.status === 200 ? { ok: true, ready: true } : { ok: false }) }).catch(() => {});
  });
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible({ timeout: 8000 });
  return asked;
}
const names = (page: Page) => page.getByRole("group", { name: "Ways to sign in" }).getByRole("button").evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")));
const tops = (page: Page) => page.getByRole("group", { name: "Ways to sign in" }).getByRole("button").evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().left)));
const flip = (page: Page, state: "hidden" | "visible") => page.evaluate((s) => {
  Object.defineProperty(document, "visibilityState", { value: s, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}, state);

test("R1 a ready call that fails at once is asked again inside the wait, and the mobile way shows without a reload", async ({ page, context }) => {
  const asked = await open(page, context, [{ status: 502 }, { status: 200 }]);
  await expect(page.getByRole("button", { name: "Continue with mobile" })).toBeVisible();
  expect(asked.length).toBe(2);
});

test("R2 a slow first answer: two ways show, nothing moves while the page is looked at, the mobile way comes when the page is back in front", async ({ page, context }) => {
  await open(page, context, [{ status: 200, delayMs: 6000 }, { status: 200 }]);
  expect(await names(page)).toEqual(["Continue with Google", "Continue with email"]);
  const before = await tops(page);
  await page.waitForTimeout(3500);   // the slow answer lands while the welcome is on screen
  expect(await names(page)).toEqual(["Continue with Google", "Continue with email"]);
  expect(await tops(page)).toEqual(before);
  await flip(page, "hidden");
  await flip(page, "visible");
  await expect(page.getByRole("button", { name: "Continue with mobile" })).toBeVisible();
});

test("R3 a slow first answer: a tap on Google during the wait still presses Google", async ({ page, context }) => {
  await context.route("https://test.supabase.co/auth/v1/authorize**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<h1>Google</h1>" }));
  await open(page, context, [{ status: 200, delayMs: 6000 }]);
  await page.waitForTimeout(1500);   // the first answer is still on its way
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/auth\/v1\/authorize\?.*provider=google/);
});
