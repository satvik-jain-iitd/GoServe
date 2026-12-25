// Stage 10 of the locked design: the small pages that open without the app (boards 071, 076, 077), and the two drawn with the phone boards (Contact and complaints, a full text).
// The plain pages are written by the build (src/legal/pages.ts); Contact and complaints is also a page of the app, opened from You.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { locked } from "./locked";

const SIZE = { d: [412, 915], n: [412, 915], s: [360, 640] } as const;
type V = keyof typeof SIZE;
const at = async (page: Page, v: V, path: string, kind = "") => {
  await page.setViewportSize({ width: SIZE[v][0], height: SIZE[v][1] });
  if (v === "n") await page.addInitScript(() => localStorage.setItem("gs-theme", "night"));
  await page.goto(path);
  if (kind) await page.evaluate((k) => document.documentElement.setAttribute("data-kind", k), kind);   // the face an iPhone gets; which phone gets which face is tested in small-pages.spec.ts
  await page.waitForFunction(() => [...document.images].filter((i) => i.offsetParent !== null).every((i) => i.complete), null, { timeout: 15_000 });
};
const scroll = async (page: Page, y: number) => { await page.locator(".sp-s").evaluate((s, y) => s.scrollTo(0, y), y); await page.waitForTimeout(200); };

// The end of a page as it was drawn. Under it stands the one row that CR-0189 added after the drawing: The full text.
const drawnEnd = (page: Page) => page.locator(".sp-s").evaluate((s) => (s.querySelector<HTMLElement>(".sp-r:last-child")!.offsetTop + 28 - s.clientHeight));

// What the owner knows of, each with its reason.
const BACK = /button extra: “Back”/;                         // the drawing's arrow is painted; the page's arrow goes back
const LINK = /button extra: “(Order here|Google Play|App Store|The full text|1915)”/;   // painted buttons in the drawing, real links in the page
const BILLS = /How long: the lawyer says|Bills: 8 financial years|box missing: 76,\d+ 19\d(\.\d)?×22 ground 255,222,89/;   // the full text (CR-0189) says eight financial years, so the short page says it too and the yellow mark is gone
const TOP = /box extra: 0,0 (412|360)×128 ground (69,101,78|28,39,64)/;   // the coloured top of the three taps: it stands in the drawing's picture, its measurement left it out
const KNOWN = [BACK, LINK, BILLS, TOP];
const SAYS = { "Hot meals from our kitchen for you in 20 mins": "Hot meals, brought to your door" };   // CR-0188 came a day after this drawing: no promise in minutes, in the app or on the web

for (const v of ["d", "n", "s"] as const) {
  test(`so-076-${v}: Privacy, on one screen`, async ({ page }) => {
    await at(page, v, "/privacy/");
    await locked(page, `so-076a-${v}`, { known: KNOWN });
    if (v === "s") return;
    await scroll(page, 655); await locked(page, `so-076b-${v}`, { known: KNOWN });
    await scroll(page, 1310); await locked(page, `so-076c-${v}`, { known: KNOWN });
    await scroll(page, await drawnEnd(page)); await locked(page, `so-076e-${v}`, { known: KNOWN, above: 887 });
    await expect(page.getByRole("link", { name: "The full text" })).toHaveAttribute("href", "/privacy/full/");
  });
  test(`so-077-${v}: Terms, on one screen`, async ({ page }) => {
    await at(page, v, "/terms/");
    await locked(page, `so-077a-${v}`, { known: KNOWN });
    if (v === "s") return;
    await scroll(page, 620); await locked(page, `so-077b-${v}`, { known: KNOWN });
    await scroll(page, await drawnEnd(page)); await locked(page, `so-077c-${v}`, { known: KNOWN, above: 887 });
    await expect(page.getByRole("link", { name: "The full text" })).toHaveAttribute("href", "/terms/full/");
  });
  test(`so-071-${v}: Get GoServe, on a phone`, async ({ page }) => {
    await at(page, v, "/get/"); await locked(page, `so-071a-${v}`, { known: KNOWN, alias: SAYS });
    await at(page, v, "/get/", "ios"); await locked(page, `so-071i-${v}`, { known: KNOWN });
    await at(page, v, "/get/", "store"); await locked(page, `so-071s-${v}`, { known: KNOWN, alias: SAYS });
  });
}

const wide = async (browser: Browser, night: boolean) => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36", deviceScaleFactor: 1, serviceWorkers: "block" });
  if (night) await c.addInitScript(() => localStorage.setItem("gs-theme", "night"));
  const page = await c.newPage(); await page.goto("/get/"); await page.waitForFunction(() => [...document.images].filter((i) => i.offsetParent !== null).every((i) => i.complete), null, { timeout: 15_000 });
  return page;
};
for (const v of ["d", "n"] as const) test(`so-071w-${v}: Get GoServe, on a wide screen`, async ({ browser }) => {
  const page = await wide(browser, v === "n");
  await expect(page.locator(".sp-qr rect").first()).toBeAttached();
  await locked(page, `so-071w-${v}`, { known: [...KNOWN, /“Sample”/], alias: SAYS });   // the drawing's code was a sample with the word on it; the page's code is real
  await page.context().close();
});

test("ph-l-full-d: a full text", async ({ page }) => {
  await at(page, "d", "/privacy/full/");
  // The drawing's words under the card were a sample of four parts; the page has the whole text of the owner's document. The head, the card and the type are the drawing's.
  await locked(page, "ph-l-full-d", { known: [BACK, /7:40|icon missing: \d+,1\d |box missing: 150,902/, /box extra: 0,0 412×132/], above: 214 });
  const type = await page.evaluate(() => { const g = (q: string) => { const s = getComputedStyle(document.querySelector(q)!); return `${s.fontSize}/${s.lineHeight} ${s.fontWeight}`; }; return [g(".sp-tx h3"), g(".sp-tx p")]; });
  expect(type).toEqual(["18px/24px 700", "16px/24px 400"]);
});
