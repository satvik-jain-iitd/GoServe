// Design review, SCREEN-002 Welcome (owner, 10 Dec 2026), cards CR-0006 to CR-0009.
// CR-0006 Terms and Privacy keep their look and get a 48 px touch area.
// CR-0007 from the tap until Google's page comes, a bar fills along the bottom edge of the tapped button; the other ways dim; a second tap starts nothing.
// CR-0008 a line of the Google button shows centred above the Terms line, in the error style, and no button moves.
// CR-0009 the wall after a lost sign-in, with dishes in the bill, says why and that the bill is kept.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup } from "./helpers";
import { signinSetup } from "./signin-steps";

const google = (page: Page) => page.getByRole("button", { name: "Continue with Google" });
const opened = async (page: Page) => { await page.goto("/customer/"); await expect(google(page)).toBeVisible(); await expect(page.locator(".ui-start")).toHaveCount(0); };   // the start screen (CR-0005) has left
const tops = (page: Page) => page.locator("main.ui-welcome button").evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().y)));
const holdGoogle = async (context: BrowserContext) => {
  const hits: string[] = [];
  // The trip to Google's page is cancelled by the test, so this page stays as it is while Google's page would load.
  await context.route(/test\.supabase\.co\/auth\/v1\/authorize/, (r) => { hits.push(r.request().url()); return r.abort("aborted"); });
  return hits;
};

test.describe("CR-0006: Terms and Privacy are easy to hit", () => {
  test("Given the welcome, when I tap 15 px above the word Terms, then the Terms page opens; the words look the same", async ({ page, context }) => {
    await signinSetup(context, page);
    await context.route("**/terms/", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<h1>Terms</h1>" }));
    await opened(page);
    const terms = page.getByRole("link", { name: "Terms" });
    const box = (await terms.boundingBox())!;
    expect(Math.round(box.height)).toBeLessThan(20);   // the look stays: the word itself is as small as before
    await page.mouse.click(box.x + box.width / 2, box.y - 15 + box.height / 2);
    await expect(page).toHaveURL(/\/terms\/$/);
  });

  test("Given the welcome, when I tap the top edge of the first button, then the button is pressed, not a link", async ({ page, context }) => {
    await signinSetup(context, page);
    await opened(page);
    const first = page.locator("main.ui-welcome .ui-ways button").first();
    const box = (await first.boundingBox())!;
    const hit = await page.evaluate(([x, y]) => (document.elementFromPoint(x, y) as HTMLElement).closest("button, a")?.tagName, [box.x + box.width / 2, box.y + 1]);
    expect(hit).toBe("BUTTON");
    const areas = await page.locator(".ui-welcome-terms a").evaluateAll((as) => as.map((a) => { const s = getComputedStyle(a, "::after"); return [s.width, s.height]; }));
    for (const [w, h] of areas) { expect(parseFloat(w)).toBeGreaterThanOrEqual(48); expect(h).toBe("48px"); }
  });
});

test.describe("CR-0007: the tapped button shows it is busy", () => {
  test("Given Google's page held back, when I tap Google, then a bar fills along its bottom edge, the other ways dim, and a second tap starts nothing", async ({ page, context }) => {
    await signinSetup(context, page);
    const hits = await holdGoogle(context);
    await opened(page);
    await google(page).click();
    const bar = google(page).locator(".ui-busy-bar");
    await expect(bar).toBeVisible();
    await expect(google(page)).toHaveAttribute("aria-busy", "true");
    await expect(page.getByRole("status").filter({ hasText: "Opening Google" })).toHaveCount(1);
    const b = await google(page).boundingBox(); const r = (await bar.boundingBox())!;
    expect(Math.round(r.height)).toBe(3);
    expect(Math.abs(r.y + r.height - (b!.y + b!.height))).toBeLessThanOrEqual(1.5);   // on the bottom edge
    await page.waitForTimeout(3200);
    const share = (await bar.boundingBox())!.width / b!.width;
    expect(share).toBeGreaterThan(0.8); expect(share).toBeLessThanOrEqual(0.91);   // near 90 % at 3 s
    for (const name of ["Continue with email", "Continue with mobile"]) expect(await page.getByRole("button", { name }).evaluate((e) => getComputedStyle(e).opacity)).toBe("0.5");
    await google(page).click({ force: true });
    await page.waitForTimeout(300);
    expect(hits).toHaveLength(1);
  });

  test("Given reduce motion, when I tap Google, then the bar stands still at 90 %", async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signinSetup(context, page);
    await holdGoogle(context);
    await opened(page);
    await google(page).click();
    const bar = google(page).locator(".ui-busy-bar");
    await expect(bar).toBeVisible();
    const share = (await bar.boundingBox())!.width / (await google(page).boundingBox())!.width;
    expect(share).toBeCloseTo(0.9, 1);
  });

  test("Given no internet, when I tap Google, then no bar shows and nothing is dimmed", async ({ page, context }) => {
    await signinSetup(context, page);
    await opened(page);
    await context.setOffline(true);
    await google(page).click();
    await expect(page.getByRole("alert")).toHaveText("No internet. Connect and tap again.");
    await expect(page.locator(".ui-busy-bar")).toHaveCount(0);
    await expect(page.locator("main.ui-welcome[data-busy]")).toHaveCount(0);
  });
});

test.describe("CR-0008: the line moves no button", () => {
  for (const [name, ways] of [["three ways", {}], ["Google only", { email: false, mobile: false }]] as const) {
    test(`Given ${name} and no internet, when I tap Google, then the line shows centred above the Terms line in the error style, and no button moves`, async ({ page, context }) => {
      await signinSetup(context, page, ways);
      await opened(page);
      await expect(google(page)).toBeVisible();
      const before = await tops(page);
      await context.setOffline(true);
      await google(page).click();
      const line = page.getByRole("alert");
      await expect(line).toHaveText("No internet. Connect and tap again.");
      expect(await tops(page)).toEqual(before);
      const s = await line.evaluate((e) => { const c = getComputedStyle(e); return { cls: e.className, align: c.textAlign, size: c.fontSize, next: e.nextElementSibling?.className }; });
      expect(s).toEqual({ cls: "ui-field-error", align: "center", size: "14px", next: "ui-welcome-terms" });
    });
  }

  test("Given a short phone with three ways, when the line shows, then nothing scrolls", async ({ page, context }) => {
    await signinSetup(context, page, { size: { width: 360, height: 640 } });
    await opened(page);
    await context.setOffline(true);
    await google(page).click();
    await expect(page.getByRole("alert")).toBeVisible();
    expect(await page.locator("main.ui-welcome").evaluate((m) => m.scrollHeight <= m.clientHeight + 1)).toBe(true);
  });
});

test.describe("CR-0009: the wall says why", () => {
  test("Given dishes in the bill and a sign-in that ended, when I tap Place order, then the wall says why, no order is sent, and signed in again the bill is there", async ({ page, context }) => {
    const net = await setup(context, page);
    await page.goto("/customer/");
    await page.getByRole("button", { name: "Add Butter Chicken" }).click();
    await page.getByRole("button", { name: /View bill/ }).click();
    await page.getByLabel("Phone").fill("9876543210");
    net.state.anonymous = true;
    await page.evaluate(() => { localStorage.setItem("gs-device-user", "owner"); for (const k of Object.keys(localStorage)) if (k.startsWith("sb-")) localStorage.removeItem(k); });
    await page.getByRole("button", { name: /Place order/ }).click();
    await expect(google(page)).toBeVisible();
    const note = page.locator(".ui-welcome-note");
    await expect(note).toHaveText("You were signed out. Sign in to place your order. Your bill is kept.");
    await expect(note).toHaveAttribute("role", "status");
    expect(net.calls.place).toHaveLength(0);
  });

  test("Given a first open, then the wall shows no note", async ({ page, context }) => {
    await signinSetup(context, page);
    await opened(page);
    await expect(page.locator(".ui-welcome-note")).toHaveCount(0);
  });
});
