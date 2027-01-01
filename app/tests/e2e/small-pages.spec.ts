// Stage 10: the small pages that open without the app (CR-0151, CR-0152, CR-0155, CR-0156, CR-0189). They are plain pages written by the build (src/legal/pages.ts).
// How they look against the drawings is in locked/small.spec.ts; here: that they open, say the right thing to the right phone, and lead where they should.
import { test, expect, type Page } from "@playwright/test";
import { scan, setup } from "./helpers";

const PAGES: [path: string, heading: string][] = [["/privacy/", "Privacy"], ["/privacy/full/", "Privacy, the full text"], ["/terms/", "Terms"], ["/terms/full/", "Terms, the full text"], ["/refunds/", "Cancelling and refunds"], ["/delivery/", "Delivery"], ["/contact/", "Contact and complaints"]];
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const LAPTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const faults = (page: Page) => { const all: string[] = []; page.on("console", (m) => { if (m.type() === "error") all.push(m.text()); }); page.on("pageerror", (e) => all.push(String(e))); return all; };

test("SP1 the bare address opens the customer app at once, with what came after it (CR-0151)", async ({ page, context }) => {
  await setup(context, page, []);
  await page.goto("/?from=card#menu");
  await expect(page).toHaveURL(/\/customer\/\?from=card#menu$/);
  await expect(page.locator("#root")).toBeAttached();
  const html = await (await page.request.get("/")).text();
  expect(html).not.toContain('id="root"');   // the page of the bare address is not the app with no role
});

for (const [path, heading] of PAGES) {
  test(`SP2 ${path} is a plain page with its own heading, in our look, with no fault and no sideways scroll`, async ({ page, request }) => {
    const res = await request.get(path); expect(res.status()).toBe(200);
    expect(await res.text()).not.toContain('id="root"');
    const bad = faults(page);
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    expect(await page.evaluate(() => getComputedStyle(document.querySelector("h1")!).fontFamily)).toContain("Bricolage Grotesque");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".sp-s *")].every((e) => e.getBoundingClientRect().right <= innerWidth + 1))).toBe(true);
    expect(bad).toEqual([]);   // the page rules let its one script run and nothing else was asked for
  });
}

for (const theme of ["day", "night"] as const) for (const path of ["/privacy/", "/terms/full/", "/contact/", "/get/"]) {
  test(`SP3 ${theme} ${path}: no serious contrast or role violation`, async ({ page, context }) => {
    await context.addInitScript((t) => { try { localStorage.setItem("gs-theme", t); } catch { /* blocked */ } }, theme);
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    expect(await scan(page)).toEqual([]);
  });
}

test("SP4 a page shows See below while there is more, and a part of it has its own address", async ({ page }) => {
  await page.goto("/privacy/");
  const strip = page.getByText("See below"), s = page.locator(".sp-s");
  await expect(strip).toBeVisible();
  await s.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect(strip).toBeHidden();
  await page.goto("/privacy/#choices");
  await expect(page.getByRole("heading", { name: "Your choices" })).toBeInViewport();
  await expect(page.getByText("In the app: You, then Delete my account.")).toBeInViewport();   // how to delete the account, at an address a shop page can name
  await page.goto("/terms/full/#part-16");
  await expect(page.getByRole("heading", { name: "16. Law and court" })).toBeInViewport();
});

test("SP5 the short pages lead to the full texts and back; the full Terms name the other pages", async ({ page }) => {
  await page.goto("/privacy/");
  await page.getByRole("link", { name: "The full text" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy, the full text" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "10. Questions and complaints" })).toBeAttached();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy", exact: true })).toBeVisible();
  await page.goto("/terms/full/");
  for (const [name, to] of [["Delivery", "/delivery/"], ["Cancelling and refunds", "/refunds/"], ["Privacy policy", "/privacy/full/"], ["Complaints", "/contact/"]]) await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute("href", to);
});

test("SP6 the You tab links Privacy and Terms; Back on the page returns to the app, and a page opened by itself goes to the app", async ({ page, context }) => {
  await setup(context, page, []);
  await page.goto("/customer/");
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  await page.getByRole("button", { name: /^You: / }).click();
  await expect(page.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms/");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/customer\//);
  const fresh = await context.newPage();
  await fresh.goto("/terms/");
  await fresh.getByRole("link", { name: "Back" }).click();
  await expect(fresh).toHaveURL(/\/customer\/$/);
});

test("SP7 a page still shows after the app's worker is ready (the shops and Google link to them)", async ({ page, context }) => {
  await setup(context, page, []);
  await page.goto("/customer/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  for (const [path, heading] of [PAGES[0], PAGES[2], PAGES[6]]) {
    await page.goto(path); await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Add / })).toHaveCount(0);
  }
});

test("SP8 Get GoServe on an Android phone: order here, or Google Play. No other shop, no file to load (CR-0152)", async ({ page }) => {
  const bad = faults(page), outside: string[] = [];
  page.on("request", (r) => { if (!/^(http:\/\/(localhost|127\.0\.0\.1)|data:)/.test(r.url())) outside.push(r.url()); });
  await page.goto("/get/");
  await expect(page.getByRole("heading", { level: 1, name: "Get GoServe" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Order here" })).toHaveAttribute("href", "/customer/");
  await expect(page.getByRole("link", { name: "Google Play" })).toHaveAttribute("href", "https://play.google.com/store/apps/details?id=in.goserve.customer");
  await expect(page.getByText("Tap the three dots")).toBeHidden();
  await expect(page.getByRole("link", { name: "App Store" })).toBeHidden();
  expect(await page.content()).not.toMatch(/github|\.apk/i);
  expect(outside).toEqual([]);   // the page asks no other site for anything
  expect(bad).toEqual([]);
});

test("SP9 Get GoServe on an iPhone: the three taps, then Order here", async ({ browser }) => {
  const c = await browser.newContext({ userAgent: IPHONE, viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: "block" }), page = await c.newPage();
  await page.goto("/get/");
  await expect(page.getByRole("heading", { level: 1, name: "GoServe on your iPhone" })).toBeVisible();
  for (const w of ["Tap the three dots", "Add to Home Screen", "Tap Add"]) await expect(page.getByText(w, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Order here" })).toHaveAttribute("href", "/customer/");
  await expect(page.getByRole("link", { name: "Google Play" })).toBeHidden();
  await c.close();
});

test("SP10 Get GoServe on a laptop: a real code of this very address to scan, and Order here", async ({ browser }) => {
  const c = await browser.newContext({ userAgent: LAPTOP, viewport: { width: 1280, height: 800 }, serviceWorkers: "block" }), page = await c.newPage();
  await page.goto("/get/");
  await expect(page.getByText("Scan with your phone's camera")).toBeVisible();
  await expect(page.getByRole("img", { name: "A code to scan with your phone" })).toBeVisible();
  const [drawn, dark] = await page.evaluate(() => [document.querySelectorAll(".sp-qr rect").length, (window as unknown as { gsQr: (t: string) => number[][] }).gsQr(`${location.origin}/get/`).flat().filter(Boolean).length]);
  expect(drawn).toBeGreaterThan(150);
  expect(drawn).toBe(dark);   // the code that stands there is the code of this address
  await expect(page.getByRole("link", { name: "Order here" })).toBeVisible();
  await page.setViewportSize({ width: 600, height: 800 });   // a narrow window: one column, nothing cut
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await c.close();
});

test("SP11 You has Contact and complaints: who to call, where to write, and Back closes it (CR-0189)", async ({ page, context }) => {
  const net = await setup(context, page, []); net.state.supportPhone = "9000000000";
  await page.goto("/customer/");
  await page.getByRole("button", { name: /^You: / }).click();
  await page.getByRole("button", { name: /Contact and complaints/ }).click();
  const here = page.getByRole("region", { name: "Contact and complaints" });
  await expect(here.getByRole("heading", { level: 1, name: "Contact and complaints" })).toBeVisible();
  await expect(here.getByText("Every complaint gets a number.")).toBeVisible();
  await expect(here.getByRole("link", { name: /Call support/ })).toHaveAttribute("href", "tel:+919000000000");
  await expect(here.getByRole("link", { name: /Write to us/ })).toHaveAttribute("href", "mailto:support@justgoserve.com");
  await expect(here.getByRole("link", { name: /National Consumer Helpline/ })).toHaveAttribute("href", "tel:1915");
  await expect(here.getByText("Avinture Technologies Private Limited")).toBeVisible();
  expect(await scan(page)).toEqual([]);
  await page.goBack();
  await expect(here).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Contact and complaints/ })).toBeVisible();
});

test("SP12 no support number set: Call support stands without a number to tap, the rest works", async ({ page, context }) => {
  await setup(context, page, []);
  await page.goto("/customer/");
  await page.getByRole("button", { name: /^You: / }).click();
  await page.getByRole("button", { name: /Contact and complaints/ }).click();
  await expect(page.getByText("Call support")).toBeVisible();
  await expect(page.getByRole("link", { name: /Call support/ })).toHaveCount(0);
  await page.getByRole("region", { name: "Contact and complaints" }).getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("region", { name: "Contact and complaints" })).toHaveCount(0);
});

test("SP13 the Google Search Console file answers its one line", async ({ request }) => {
  const res = await request.get("/google55109da819aaecf2.html");
  expect(res.status()).toBe(200);
  expect((await res.text()).trim()).toBe("google-site-verification: google55109da819aaecf2.html");
});
