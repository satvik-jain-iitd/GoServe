// Epic #1953, UI mistakes root 2 and checks 19, 20: the password step in WebKit (iPhone). Show sits inside the field, a long password never runs under it,
// the longest email on the "For" line wraps inside the slip, and nothing scrolls sideways.
import { test, expect } from "@playwright/test";
import { signinSetup, slip, toEmail } from "./signin-steps";

test("W1 the password step fits on an iPhone with the longest email and a long password", async ({ page, context }) => {
  await signinSetup(context, page);
  await toEmail(page);
  const long = "a".repeat(64) + "@" + "d".repeat(58) + "." + "e".repeat(60) + "." + "f".repeat(60) + ".in";
  await slip(page).getByLabel("Email", { exact: true }).fill(long);
  await slip(page).getByRole("button", { name: "Continue" }).click();
  await expect(slip(page).getByRole("heading", { name: "Set a password" })).toBeVisible();
  await slip(page).getByLabel("Password", { exact: true }).fill("x".repeat(72));
  const m = await page.evaluate(() => {
    const r = (q: string) => document.querySelector(q)!.getBoundingClientRect();
    const input = document.querySelector<HTMLInputElement>("#otp-password")!;
    return { doc: document.scrollingElement!.scrollWidth - innerWidth, slip: r(".ui-slip").right, sub: r(".ui-welcome-sub").right, field: r("#otp-password"),
      show: r(".ui-pw-show"), pad: parseFloat(getComputedStyle(input).paddingRight) };
  });
  expect(m.doc).toBeLessThanOrEqual(0);
  expect(m.sub).toBeLessThanOrEqual(m.slip);
  expect(m.show.right).toBeLessThanOrEqual(m.field.right);
  expect(m.show.left).toBeGreaterThanOrEqual(m.field.left);
  expect(m.field.right - m.pad).toBeLessThanOrEqual(m.show.left + 1);   // the typed text stops before Show
  expect(m.show.height).toBeGreaterThanOrEqual(44);
});
