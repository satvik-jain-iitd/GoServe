// Epic #1953, UI mistakes checks 4, 5 and 20 (docs/UI_MISTAKES.md): the new screens have no serious contrast or role fault in day and night, the longest
// email does not push the page sideways, and a phone turned to landscape still shows every part without a sideways scroll. Edge cases 7, 45, 49.
import { test, expect } from "@playwright/test";
import { scan as axeScan } from "./helpers";
import { signinSetup, slip, toCode, toEmail } from "./signin-steps";

for (const t of ["day", "night"] as const) {
  test(`A1 the ways, the email, password and code steps have no serious contrast or role fault in ${t}`, async ({ page, context }) => {
    await context.addInitScript((v) => localStorage.setItem("gs-theme", v), t);
    await signinSetup(context, page);
    await page.goto("/customer/");
    await expect(slip(page).getByRole("button", { name: "Continue with email" })).toBeVisible();
    expect(await axeScan(page)).toEqual([]);
    await slip(page).getByRole("button", { name: "Continue with email" }).click();
    expect(await axeScan(page)).toEqual([]);
    await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com");
    await slip(page).getByRole("button", { name: "Continue" }).click();
    await expect(slip(page).getByRole("heading", { name: "Set a password" })).toBeVisible();
    expect(await axeScan(page)).toEqual([]);   // the password step (frame pb2)
    await toCode(page);
    expect(await axeScan(page)).toEqual([]);
  });
}

test("A2 the longest email (254 characters) stays inside its box and the page does not scroll sideways", async ({ page, context }) => {
  await signinSetup(context, page, { size: { width: 320, height: 568 } });
  await toEmail(page);
  const long = `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(58)}.in`;
  expect(long.length).toBe(254);
  await slip(page).getByLabel("Email", { exact: true }).fill(long);
  await expect(slip(page).getByRole("button", { name: "Continue" })).toBeEnabled();
  const w = await page.evaluate(() => ({ doc: document.scrollingElement!.scrollWidth - innerWidth, box: document.querySelector("#otp-email")!.getBoundingClientRect().right }));
  expect(w.doc).toBeLessThanOrEqual(0);
  expect(w.box).toBeLessThanOrEqual(320);
  await slip(page).getByRole("button", { name: "Continue" }).click();
  await expect(slip(page).getByRole("heading", { name: "Set a password" })).toBeVisible();   // the "For <email>" line of the password step
  const sent = await page.evaluate(() => { const e = document.querySelector<HTMLElement>(".ui-welcome-sub")!; return { right: e.getBoundingClientRect().right, doc: document.scrollingElement!.scrollWidth - innerWidth }; });
  expect(sent.doc).toBeLessThanOrEqual(0);
  expect(sent.right).toBeLessThanOrEqual(320);
});

test("A3 landscape: every part of the ways screen can be reached and nothing scrolls sideways", async ({ page, context }) => {
  await signinSetup(context, page, { size: { width: 844, height: 390 } });
  await page.goto("/customer/");
  const last = slip(page).getByRole("button", { name: "Continue with mobile" });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  expect(await page.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
