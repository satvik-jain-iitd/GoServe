// Story #1133 (boards O0g-C, N0b, A1c; owner approved 9 Nov; ShipQuick #164): the first-open steps share one layout. The slip runs to 24 px above the edge plus the safe area; the main
// (filled) button is last at the bottom, an outline one sits above it, and the main button has the same y on every step; the hero (thali plate, bell, pin circle) centre sits 268 px
// below the slip top; nothing scrolls sideways at 320 px with large text. Search for my address opens the search, focused, and Type it by hand is gone.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup } from "./helpers";

type Step = { name: string; main: string; ghost?: string; hero: string };
const WELCOME: Step = { name: "welcome", main: "Continue with Google", hero: ".ui-thali" };
const ALERTS: Step = { name: "alerts", main: "Turn on alerts", ghost: "I'll check the app myself", hero: ".ui-bellbadge" };
const AREA: Step = { name: "area", main: "Use my current location", ghost: "Search for my address", hero: ".ui-pinbadge" };

async function open(page: Page, context: BrowserContext, s: Step) {
  const net = await setup(context, page, [], { guest: s === WELCOME, pin: null });
  await context.addInitScript(() => { Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }); });
  if (s === AREA) await context.addInitScript(() => { try { localStorage.setItem("gs_alerts_asked", "1"); } catch { /* blocked */ } });
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: s.main })).toBeVisible();
  return net;
}
const slip = (page: Page) => page.locator(".ui-slip").first();
const y = async (page: Page, name: string) => (await page.getByRole("button", { name }).boundingBox())!;

const seen: Record<string, { main: { y: number; h: number }; ghost?: { y: number; h: number }; slipTop: number; slipBottom: number; hero: { y: number; h: number } }> = {};
test.describe.configure({ mode: "serial" });
for (const s of [WELCOME, ALERTS, AREA]) {
  test(`measure ${s.name}`, async ({ page, context }) => {
    await open(page, context, s);
    const bb = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
    const main = await y(page, s.main), ghost = s.ghost ? await y(page, s.ghost) : undefined, sl = (await slip(page).boundingBox())!, hero = await bb(s.hero);
    seen[s.name] = { main: { y: main.y, h: main.height }, ghost: ghost && { y: ghost.y, h: ghost.height }, slipTop: sl.y, slipBottom: sl.y + sl.height, hero: { y: hero.y, h: hero.height } };
  });
}

test("S1 the main button has the same y on all three steps, and the slip ends 24 px above the edge", async ({ page }) => {
  const mains = Object.values(seen).map((v) => v.main.y);
  expect(Math.max(...mains) - Math.min(...mains)).toBeLessThanOrEqual(2);
  const tops = Object.values(seen).map((v) => v.slipTop);
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);   // and the slip starts at the same height, so the steps do not jump
  for (const v of Object.values(seen)) expect(Math.abs(v.slipBottom - (page.viewportSize()!.height - 24))).toBeLessThanOrEqual(2);
});

test("S2 the outline button sits above the main one, and the main one is last, at the foot of the slip", async () => {
  for (const n of ["alerts", "area"]) {
    const v = seen[n];
    expect(v.ghost!.y + v.ghost!.h).toBeLessThanOrEqual(v.main.y);
    expect(v.main.y + v.main.h).toBeGreaterThan(v.slipBottom - 40);
  }
});

test("S3 the hero centre sits 268 px below the slip top on every step", async () => {
  for (const n of ["alerts", "area"]) expect(Math.abs(seen[n].hero.y + seen[n].hero.h / 2 - (seen[n].slipTop + 268))).toBeLessThanOrEqual(2);
  expect(Math.abs(seen.welcome.hero.y + seen.welcome.hero.h * 0.583 - (seen.welcome.slipTop + 268))).toBeLessThanOrEqual(2);   // board O0g-F: the thali's plate centre (58.3 % down the picture) is on the same 268
});

test("S4 at 320 px with large text nothing scrolls sideways and no button clips its words", async ({ page, context }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const s of [ALERTS]) {   // each step is its own start: the other two are covered by the same rules in the next two tests
    await open(page, context, s);
    await page.addStyleTag({ content: "html { font-size: 130%; } .ui-kicker, .ui-welcome-kicker { font-size: 17px !important; }" });
    const m = await page.evaluate(() => ({ s: document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth, l: (document.querySelector(".ui-landing, .ui-welcome") as HTMLElement).scrollWidth - (document.querySelector(".ui-landing, .ui-welcome") as HTMLElement).clientWidth,
      clipped: [...document.querySelectorAll<HTMLElement>(".ui-landing .ui-btn, .ui-welcome .ui-btn")].filter((b) => b.scrollHeight > b.clientHeight + 1).length }));
    expect([m.s, m.l, m.clipped]).toEqual([0, 0, 0]);
  }
});

for (const s of [WELCOME, AREA]) {
  test(`S4 ${s.name}: at 320 px with large text nothing scrolls sideways and no button clips its words`, async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, context, s);
    await page.addStyleTag({ content: "html { font-size: 130%; } .ui-kicker, .ui-welcome-kicker { font-size: 17px !important; }" });
    const m = await page.evaluate(() => ({ s: document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth, l: (document.querySelector(".ui-landing, .ui-welcome") as HTMLElement).scrollWidth - (document.querySelector(".ui-landing, .ui-welcome") as HTMLElement).clientWidth,
      clipped: [...document.querySelectorAll<HTMLElement>(".ui-landing .ui-btn, .ui-welcome .ui-btn")].filter((b) => b.scrollHeight > b.clientHeight + 1).length }));
    expect([m.s, m.l, m.clipped]).toEqual([0, 0, 0]);
  });
}

test("S5 Type it by hand is gone; Search for my address opens the search, focused", async ({ page, context }) => {
  await open(page, context, AREA);
  await expect(page.getByRole("button", { name: "Type it by hand" })).toHaveCount(0);
  await page.getByRole("button", { name: "Search for my address" }).click();
  const search = page.getByRole("searchbox", { name: "Search an area or address" });
  await expect(search).toBeVisible();
  await expect(search).toBeFocused();
  await expect(page.getByRole("heading", { name: "Serving at", exact: true, level: 1 })).toBeVisible();   // story 1530: one search, the Deliver to search; a pick lands on the pin map
});

const PLACES = { status: 200, body: { ok: true, results: [{ name: "Green Park", address: "Green Park, Delhi, 110016", lat: 28.5599, lng: 77.2065, pin: "110016", served: true }] } };
test("S7 a search from the first-open screen shows results and a pick lands on the pin map at the place (story 1530: one search)", async ({ page, context }) => {
  const net = await open(page, context, AREA);
  net.state.places = PLACES;
  await page.getByRole("button", { name: "Search for my address" }).click();
  const search = page.getByRole("searchbox", { name: "Search an area or address" });
  await search.fill("green park");
  await search.press("Enter");
  await page.getByRole("button", { name: /Green Park/ }).first().click();
  await expect(page.getByRole("region", { name: "Pin map" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm & proceed" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Places" })).toHaveCount(0);
  await expect(page.getByRole("searchbox")).toHaveCount(0);   // the results close after a pick
});

test("S6 Use my current location with the location refused says so (bug 1526, story 1995: the page cannot tell a block from the switch); Search for my address then lands on the same search, focused", async ({ page, context }) => {
  await open(page, context, AREA);
  await context.setGeolocation(null as never).catch(() => undefined);
  await page.addInitScript(() => { navigator.geolocation.getCurrentPosition = (_ok, err) => err?.({ code: 1, message: "denied" } as GeolocationPositionError); });
  await page.reload();
  await page.getByRole("button", { name: "Use my current location" }).click();
  await expect(page.getByRole("group", { name: "Your address" }).getByRole("status")).toContainText("Location is off or not allowed");
  await page.getByRole("button", { name: "Search for my address" }).click();
  await expect(page.getByRole("searchbox", { name: "Search an area or address" })).toBeFocused();
});

// Story #1133 (owner test T3): the error under the number is centred, role alert, and 12 px above the main button.
// Epic 1953 (frame num_after.html): the error takes the place of the line under the field, centred; Send code stays at the bottom and nothing moves.
test("S8 the number error line is centred and sits where the hint line was, under the field", async ({ page, context }) => {
  await setup(context, page, [], { guest: true });
  await context.addInitScript(() => { try { localStorage.setItem("gs-otp-gate", "1"); } catch { /* blocked */ } });
  const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await context.route("https://test.supabase.co/functions/v1/otp/*", (r) => r.request().method() === "OPTIONS" ? r.fulfill({ status: 204, headers: CORS })
    : r.request().url().endsWith("/ready") ? r.fulfill({ status: 200, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ ok: true, ready: true }) })
    : r.fulfill({ status: 429, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ ok: false, error: "too_many_sends", message: "Too many codes. Try again in a few minutes." }) }));
  await page.goto("/customer/");
  await page.getByRole("button", { name: "Continue with mobile" }).click();
  const hint = (await page.locator(".ui-signin-line").boundingBox())!;
  const send0 = (await page.getByRole("button", { name: "Send code" }).boundingBox())!;
  await page.getByLabel("Mobile", { exact: true }).fill("9876543210");
  await page.getByRole("button", { name: "Send code" }).click();
  const err = page.getByRole("alert").filter({ hasText: "Too many codes" });
  await expect(err).toBeVisible();
  const [e, b, vp] = [(await err.boundingBox())!, (await page.getByRole("button", { name: "Send code" }).boundingBox())!, page.viewportSize()!];
  expect(Math.abs(e.x + e.width / 2 - vp.width / 2)).toBeLessThanOrEqual(2);
  expect(await err.evaluate((el) => getComputedStyle(el).textAlign)).toBe("center");
  expect(Math.abs(e.y - hint.y)).toBeLessThanOrEqual(1);
  expect(b).toEqual(send0);
});

// Story 1471: on the smallest phones the alerts and location steps fit with no scroll; the filled button's bottom edge is inside the screen.
for (const [w, h] of [[320, 568], [360, 649]] as const) {
  for (const s of [ALERTS, AREA]) {
    test(`S9 ${s.name} at ${w} x ${h}: no scroll, the filled button in view`, async ({ page, context }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, context, s);
      expect(await page.evaluate(() => { const l = document.querySelector(".ui-landing") as HTMLElement; return [document.scrollingElement!.scrollHeight - window.innerHeight, l.scrollHeight - l.clientHeight]; })).toEqual([0, 0]);   // neither the page nor the step scrolls
      const main = await y(page, s.main);
      expect(main.y + main.height).toBeLessThanOrEqual(h);
    });
  }
}
