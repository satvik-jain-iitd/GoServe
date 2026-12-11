// Story 1998 (epic 1986): the first-open location step. While the phone is found the rider and his road never meet a button; when finding fails the two
// buttons keep their order and their box (rule 23, no layout shift: only the message box changes); the location button then says what the line says (Try again)
// and can be tapped; Search for my address can be tapped all through the wait (up to 15 s).
import { test, expect, type Page } from "@playwright/test";
import { setup } from "./helpers";

type W = Window & { __fail: (code: number) => void; __ok: () => void; __wait: () => void };
// The phone's location, held until the test answers: every read waits; __fail(code) fails the waiting reads and every later one; __ok() gives a place.
async function open(page: Page, context: Parameters<typeof setup>[0], w: number, h: number) {
  await page.setViewportSize({ width: w, height: h });
  await setup(context, page, [], { pin: null });
  await page.addInitScript(() => {
    const win = window as unknown as W;
    let mode: number | "wait" | "ok" = "wait";
    const waiting: { ok: (x: unknown) => void; bad: (x: unknown) => void }[] = [];
    const at = { coords: { latitude: 28.5677, longitude: 77.2432, accuracy: 20, speed: null } };
    Object.defineProperty(navigator, "permissions", { value: { query: async () => ({ state: "prompt" }) }, configurable: true });
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: (ok: (x: unknown) => void, bad: (x: unknown) => void) => {
      if (typeof mode === "number") bad({ code: mode }); else if (mode === "ok") ok(at); else waiting.push({ ok, bad });
    } } });
    win.__fail = (code) => { mode = code; waiting.splice(0).forEach((r) => r.bad({ code })); };
    win.__ok = () => { mode = "ok"; waiting.splice(0).forEach((r) => r.ok(at)); };
    win.__wait = () => { mode = "wait"; };
  });
  await page.goto("/customer/");
  await expect(page.getByRole("button", { name: "Use my current location" })).toBeVisible();
  await page.waitForTimeout(1500);   // the rider has ridden in
}
const boxes = (page: Page) => page.locator(".ui-slip .ui-btn").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { words: e.textContent, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
const meet = (a: DOMRect, b: DOMRect, gap: number) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;

for (const [w, h] of [[360, 720], [390, 844]]) {
  test(`Given the first-open location step at ${w} px, when the phone is being found, then the rider and his road never meet a button`, async ({ page, context }) => {
    await open(page, context, w, h);
    await page.getByRole("button", { name: "Use my current location" }).click();
    await expect(page.getByRole("button", { name: "Use my current location" })).toHaveAttribute("aria-busy", "true");   // CR-0032: the words stay, the bar shows
    const hit = await page.evaluate((m) => {
      const lane = document.querySelector(".ui-lane");
      if (!lane || getComputedStyle(lane).display === "none") return [];
      const near = new Function("a", "b", "gap", `return (${m})(a, b, gap)`) as (a: DOMRect, b: DOMRect, gap: number) => boolean;
      const parts = [lane, ...lane.querySelectorAll(".ui-lane-road, .ui-ride, svg")].map((e) => e.getBoundingClientRect());
      return [...document.querySelectorAll(".ui-slip .ui-btn")].filter((b) => parts.some((p) => near(p, b.getBoundingClientRect(), 8))).map((b) => b.textContent);
    }, meet.toString());
    expect(hit, "buttons the rider lane meets (8 px kept clear)").toEqual([]);
  });

  test(`Given the first-open location step at ${w} px, when finding fails, then the buttons keep their order and their box and only the message box changes`, async ({ page, context }) => {
    await open(page, context, w, h);
    await page.getByRole("button", { name: "Use my current location" }).click();
    await expect(page.getByRole("button", { name: "Use my current location" })).toHaveAttribute("aria-busy", "true");   // CR-0032: the words stay, the bar shows
    const finding = await boxes(page);
    await page.evaluate(() => (window as unknown as W).__fail(3));
    await expect(page.getByRole("group", { name: "Your address" }).getByRole("status")).toContainText("Try again");
    const failed = await boxes(page);
    expect(failed.map((b) => b.words)).toEqual(["Search for my address", "Try again"]);
    expect(failed.map(({ x, y, w: bw, h: bh }) => ({ x, y, bw, bh })), "the same box in both states").toEqual(finding.map(({ x, y, w: bw, h: bh }) => ({ x, y, bw, bh })));
    expect(finding.map((b) => b.words)).toEqual(["Search for my address", "Use my current location"]);
  });

  test(`Given the first-open location step at ${w} px, when finding fails, then Try again can be tapped, and Search for my address rests while the phone is asked (CR-0032)`, async ({ page, context }) => {
    await open(page, context, w, h);
    await page.getByRole("button", { name: "Use my current location" }).click();
    await expect(page.getByRole("button", { name: "Use my current location" })).toHaveAttribute("aria-busy", "true");   // CR-0032: the words stay, the bar shows
    await expect(page.getByRole("button", { name: "Search for my address" })).toHaveClass(/ui-rest/);   // CR-0032: the other button rests while the phone is asked
    await page.evaluate(() => (window as unknown as W).__fail(3));
    const line = page.getByRole("group", { name: "Your address" }).getByRole("status");
    await expect(line).toHaveText("Your phone has not found you yet. Try again, or search for your address.");
    const again = page.getByRole("button", { name: "Try again", exact: true });
    await expect(again).toBeEnabled();
    await expect(again).not.toHaveAttribute("aria-busy", "true");
    await expect(page.getByRole("button", { name: "Search for my address" })).not.toHaveClass(/ui-rest/);
    // A second try: while it reads, the old line goes, so the words never say "Try again" next to a busy button.
    await page.evaluate(() => (window as unknown as W).__wait());
    await again.click();
    await expect(again).toHaveAttribute("aria-busy", "true");
    await expect(line).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Search for my address" })).toHaveClass(/ui-rest/);
  });
}
