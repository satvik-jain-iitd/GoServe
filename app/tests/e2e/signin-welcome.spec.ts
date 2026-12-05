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

test("W1 all on: email, Google, mobile in that order; only mobile is filled", async ({ page, context }) => {
  await open(page, context, { email: true, mobile: true });
  expect(await ways(page)).toEqual([
    { name: "Continue with email", filled: false }, { name: "Continue with Google", filled: false }, { name: "Continue with mobile", filled: true },
  ]);
});

test("W2 email on, mobile off: email then Google, Google is filled", async ({ page, context }) => {
  await open(page, context, { email: true, mobile: false });
  expect(await ways(page)).toEqual([{ name: "Continue with email", filled: false }, { name: "Continue with Google", filled: true }]);
});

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

test("W5 the marks and the words of the three buttons start on one line; the Terms line sits right above the buttons", async ({ page, context }) => {
  await open(page, context, { email: true, mobile: true });
  const m = await page.evaluate(() => {
    const bs = [...document.querySelectorAll<HTMLElement>(".ui-ways .ui-btn")];
    const first = (b: HTMLElement) => b.children[0].getBoundingClientRect().left;   // the mark
    const word = (b: HTMLElement) => b.children[1].getBoundingClientRect().left;   // the words
    const terms = document.querySelector(".ui-welcome-terms")!.getBoundingClientRect();
    return { marks: bs.map(first), words: bs.map(word), heights: bs.map((b) => b.getBoundingClientRect().height), radius: getComputedStyle(bs[0]).borderTopLeftRadius,
      gap: bs[0].getBoundingClientRect().top - terms.bottom };
  });
  expect(Math.max(...m.marks) - Math.min(...m.marks)).toBeLessThan(1);
  expect(Math.max(...m.words) - Math.min(...m.words)).toBeLessThan(1);
  expect(m.heights).toEqual([56, 56, 56]);
  expect(m.radius).toBe("6px");
  expect(m.gap).toBeGreaterThanOrEqual(0);
  expect(m.gap).toBeLessThan(20);
});

for (const [width, height] of [[320, 568], [360, 640], [360, 800], [375, 667], [390, 844], [412, 915], [430, 932]]) {
  test(`W6 ${width}x${height}: no scroll, every button whole and inside the screen, nothing overlaps; a thali under 96 px is not shown`, async ({ page, context }) => {
    await open(page, context, { email: true, mobile: true }, { width, height });
    const m = await page.evaluate(() => {
      const main = document.querySelector<HTMLElement>(".ui-welcome")!;
      const rects = [...document.querySelectorAll<HTMLElement>(".ui-welcome-title, .ui-welcome-sub, .ui-welcome-terms, .ui-ways .ui-btn")].map((e) => e.getBoundingClientRect());
      const thali = document.querySelector<HTMLElement>(".ui-welcome-thali .ui-thali");
      const th = thali ? thali.getBoundingClientRect() : null;
      let overlap = false;
      for (let i = 1; i < rects.length; i++) if (rects[i].top < rects[i - 1].bottom - 0.5) overlap = true;
      return { scroll: main.scrollHeight - main.clientHeight, docScroll: document.scrollingElement!.scrollHeight - innerHeight, bottom: rects.at(-1)!.bottom, vh: innerHeight,
        overlap, thaliH: th && getComputedStyle(thali!).display !== "none" ? th.height : 0 };
    });
    expect(m.scroll).toBeLessThanOrEqual(0);
    expect(m.docScroll).toBeLessThanOrEqual(0);
    expect(m.bottom).toBeLessThanOrEqual(m.vh);
    expect(m.overlap).toBe(false);
    expect(m.thaliH === 0 || m.thaliH >= 96).toBe(true);
  });
}
