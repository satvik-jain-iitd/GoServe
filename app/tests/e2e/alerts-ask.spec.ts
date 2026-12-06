// Story #1049 part 2 (board N0): first open, after the number, order alerts are asked once, before the location. Turn on asks the phone's permission and moves on either way;
// Not now moves on without asking. Where alerts are blocked or the phone has none, the step is not shown.
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { phoneLoc, setup } from "./helpers";

async function phone(context: BrowserContext, permission: "default" | "denied" | "granted", answer: "granted" | "denied" = "denied") {
  await context.addInitScript(([perm, ans]) => {
    Object.defineProperty(Notification, "permission", { get: () => perm, configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = async () => { (window as unknown as { __asked: number }).__asked = ((window as unknown as { __asked?: number }).__asked ?? 0) + 1; return ans; };
  }, [permission, answer]);
}
const step2 = (page: import("@playwright/test").Page) => page.getByRole("group", { name: "Order alerts" });
const asked = (page: import("@playwright/test").Page) => page.evaluate(() => (window as unknown as { __asked?: number }).__asked ?? 0);

test("S1 first open shows Order alerts, no step count, before the location ask", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await phone(context, "default");
  await page.goto("/customer/");
  await expect(step2(page)).toBeVisible();
  await expect(step2(page)).not.toContainText(/Step \d of \d/);   // 1404: no step count
  await expect(page.locator(".ui-slip-head")).toHaveCount(0);   // 1404: the slip has no top line either
  await expect(page.getByRole("heading", { name: "Get order alerts" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Use my current location" })).toHaveCount(0);
  expect(await asked(page)).toBe(0);   // nothing is asked until the tap
});

test("S2 Turn on alerts asks the permission and moves on to the location, even when the phone says no; it is never asked again", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await phone(context, "default", "denied");
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Turn on alerts" }).click();
  await expect(page.getByRole("button", { name: "Use my current location" })).toBeVisible();
  await expect(page.getByText(/Step \d of \d/)).toHaveCount(0);   // 1404 (owner, 13 Nov): no step count anywhere
  expect(await asked(page)).toBe(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Use my current location" })).toBeVisible();
  await expect(step2(page)).toHaveCount(0);
});

test("S3 Not now moves on without asking the phone", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await phone(context, "default");
  await page.goto("/customer/");
  await page.getByRole("button", { name: "I'll check the app myself" }).click();
  await expect(page.getByRole("button", { name: "Use my current location" })).toBeVisible();
  expect(await asked(page)).toBe(0);
});

test("S4 alerts blocked in the phone settings: the step is not shown", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await phone(context, "denied");
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: "Use my current location" })).toBeVisible();
  await expect(step2(page)).toHaveCount(0);
});

// Story #1116 (TC 2.1): Turn on alerts always moves on. When the phone's permission call never settles (iPhone Safari outside the home-screen app), the screen waits about 8 seconds and goes to step 3.
test("TC 2.1 Turn on alerts always moves on, even when the phone never answers (#1116)", async ({ page, context }) => {
  await setup(context, page, [], { pin: null });
  await context.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = () => new Promise(() => undefined);   // never settles
  });
  await page.clock.install();
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Turn on alerts" }).click();
  await expect(step2(page)).toBeVisible();   // still waiting
  await page.clock.fastForward(8_500);
  await expect(page.getByRole("button", { name: "Use my current location" })).toBeVisible();
  await expect(page.getByText(/Step \d of \d/)).toHaveCount(0);   // 1404 (owner, 13 Nov): no step count anywhere
});

// Issue #1849 (QA 30 Nov, emulator 360x640): on the alert ask and the location step nothing may sit on another part. Measured in a real browser: every pair of visible boxes of the slip
// (title, line, hero, sample chip, lane, note, buttons) must not intersect. PROOF=/tmp/art/proof/<tag> also writes the pictures; SWEEP=1 runs heights from 640 to 880.
const SIZES: readonly (readonly [number, number])[] = process.env.SWEEP ? [640, 680, 700, 701, 720, 740, 760, 780, 800, 820, 840, 880].map((h) => [360, h] as const) : [[360, 560], [360, 640], [360, 740], [412, 915]];
const PARTS = ".ui-slip-title, .ui-slip-why, .ui-hero-abs, .ui-alert-sample, .ui-lane, .ui-loc-note, .ui-slip-later, .ui-slip-body > button";

async function partsOf(page: Page) {
  return page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => {
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return { name: (e.className || e.tagName) + ":" + (e.textContent ?? "").trim().slice(0, 24), x: r.x, y: r.y, w: r.width, h: r.height, shown: r.width > 0 && r.height > 0 && cs.display !== "none" && cs.visibility !== "hidden" };
  }).filter((b) => b.shown), PARTS);
}
// Rule 11 and rule 2: no scroll, the slip fully on the screen, the title inside the slip.
async function fits(page: Page) {
  return page.evaluate(() => {
    const d = document.documentElement; const sl = document.querySelector(".ui-slip")!.getBoundingClientRect(); const t = document.querySelector(".ui-slip-title")!.getBoundingClientRect();
    const land = document.querySelector(".ui-landing") as HTMLElement;
    return { scroll: Math.max(d.scrollHeight - d.clientHeight, land.scrollHeight - land.clientHeight), slipTop: sl.top, slipBottom: sl.bottom, vh: window.innerHeight, titleInside: t.top >= sl.top };
  });
}
function overlapsOf(bs: Awaited<ReturnType<typeof partsOf>>) {
  const hit: string[] = [];
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j];
    if (a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5) hit.push(`${a.name} x ${b.name}`);
  }
  return hit;
}
const proofShot = async (page: Page, name: string) => { if (process.env.PROOF) await page.screenshot({ path: `${process.env.PROOF}-${name}.png` }); };

async function alertsAskScreen(context: BrowserContext, page: Page) {
  await context.addInitScript(() => Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }));
  await setup(context, page, [], { pin: null });
  await page.goto("/customer/");
  await page.getByRole("heading", { name: "Get order alerts" }).waitFor();
  await page.waitForTimeout(1500);   // the sample drops in once, the asks fade in
}
async function locationError(context: BrowserContext, page: Page) {
  await context.addInitScript(() => Object.defineProperty(Notification, "permission", { get: () => "denied", configurable: true }));
  await setup(context, page, [], { pin: null });
  await phoneLoc(page, { perm: "granted", pos: 3 });   // the phone answers too slowly: the note "Your phone has not found you yet"
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Use my current location" }).click();
  await page.locator(".ui-loc-note").waitFor({ timeout: 15_000 });
  await page.waitForTimeout(500);
}

for (const [w, h] of SIZES) {
  test(`alert ask at ${w}x${h}: no part sits on another`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    await alertsAskScreen(context, page);
    await proofShot(page, `alerts-${w}x${h}`);
    expect(overlapsOf(await partsOf(page))).toEqual([]);
    const f = await fits(page);
    expect(f.scroll).toBeLessThanOrEqual(1);
    expect(f.slipTop).toBeGreaterThanOrEqual(0);
    expect(f.slipBottom).toBeLessThanOrEqual(f.vh);
    expect(f.titleInside).toBe(true);
  });
  test(`location step with a note at ${w}x${h}: the hero does not cover the note`, async ({ page, context }) => {
    await page.setViewportSize({ width: w, height: h });
    await locationError(context, page);
    await proofShot(page, `location-${w}x${h}`);
    expect(overlapsOf(await partsOf(page))).toEqual([]);
    const f = await fits(page);
    expect(f.scroll).toBeLessThanOrEqual(1);
    expect(f.slipTop).toBeGreaterThanOrEqual(0);
    expect(f.slipBottom).toBeLessThanOrEqual(f.vh);
    expect(f.titleInside).toBe(true);
  });
}
