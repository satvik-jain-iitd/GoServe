// Story 1949: GoServe is one word with the pin after it, on every app. The file is 1477 x 246; its box stays the old 7:1 (so nothing moves), the picture is centred in it, and so is the line under it.
import { test, expect, type Page } from "@playwright/test";
import { setup } from "./helpers";

const centre = (page: Page, kicker: string) => page.evaluate((k) => {
  const row = (document.querySelector(".ui-welcome header, .ui-landing-head") as HTMLElement).getBoundingClientRect();
  const img = document.querySelector("img.ui-lockup") as HTMLImageElement;
  const r = img.getBoundingClientRect();
  const p = Array.from(document.querySelectorAll(".ui-welcome-kicker, .ui-kicker")).find((e) => e.textContent === k) as HTMLElement;
  const t = document.createRange(); t.selectNodeContents(p); const tr = t.getBoundingClientRect();
  return { natural: [img.naturalWidth, img.naturalHeight], ratio: r.width / r.height, logoGap: (r.left - row.left) - (row.right - r.right), textGap: (tr.left - row.left) - (row.right - tr.right), letterH: r.height, rowW: row.width, fit: { fit: getComputedStyle(img).objectFit, pos: getComputedStyle(img).objectPosition } };
}, kicker);

test.use({ viewport: { width: 390, height: 844 } });
// Design review card CR-0005: the customer app opens with the name on a start screen that then leaves. These checks are about the name on the screen under it.
const started = (page: Page) => expect(page.locator(".ui-start")).toHaveCount(0);

for (const [path, kicker, guest] of [["/customer/", "Hot meals from our kitchen for you in 20 mins", true], ["/kitchen/", "Kitchen app · tickets in, food out", true]] as const) {
  test(`L1 ${path} lockup is the one-word file, 1477:246, and it and its line are centred`, async ({ page, context }) => {
    await setup(context, page, [], { guest });
    await page.goto(path);
    await started(page);
    await expect(page.locator("img.ui-lockup")).toBeVisible();
    await expect.poll(() => page.locator("img.ui-lockup").evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    const m = await centre(page, kicker);
    expect(m.natural).toEqual([1477, 246]);
    expect(Math.abs(m.ratio - 7)).toBeLessThan(0.02);   // the box is the old one: a seventh of the row high, nothing moves
    expect(m.fit).toEqual({ fit: "contain", pos: "50% 50%" });
    expect(Math.abs(m.logoGap)).toBeLessThan(2);
    expect(Math.abs(m.textGap)).toBeLessThan(2);
    expect(Math.abs(m.letterH - m.rowW / 7)).toBeLessThan(0.5);   // the letters keep the height the old lockup had: a seventh of the row (the old box was 7:1)
  });
}

test("L2 the admin landing is centred too", async ({ page, context }) => {
  await setup(context, page, [], { guest: true });
  await page.goto("/admin/");
  await expect(page.locator("img.ui-lockup")).toBeVisible();
  const m = await centre(page, "Admin · the city in one hand");
  expect(m.natural).toEqual([1477, 246]);
  expect(Math.abs(m.logoGap)).toBeLessThan(2);
  expect(Math.abs(m.textGap)).toBeLessThan(2);
});

test("L3 offline the logo keeps its shape (story 1107)", async ({ page, context }) => {
  await setup(context, page, [], { guest: true });
  await page.route("**/brand/lockup-day.webp", (r) => r.abort());
  await page.goto("/customer/");
  await expect(page.getByRole("heading", { name: "Sign in to start" })).toBeVisible();
  await started(page);
  const box = await page.locator("img.ui-lockup").boundingBox();
  expect(box!.width / box!.height).toBeCloseTo(7, 1);
});

test("L4 the rider landing (a signed-in phone that is not a rider) is centred too", async ({ page, context }) => {
  const net = await setup(context, page, []);
  net.state.rider = null;
  await page.goto("/rider/");
  await expect(page.locator("img.ui-lockup")).toBeVisible();
  const m = await centre(page, "Rider app · one delivery at a time");
  expect(m.natural).toEqual([1477, 246]);
  expect(Math.abs(m.logoGap)).toBeLessThan(2);
  expect(Math.abs(m.textGap)).toBeLessThan(2);
});
