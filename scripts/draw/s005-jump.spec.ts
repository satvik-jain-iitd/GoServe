// SCREEN-005: pictures of the jump on the UNTOUCHED build (:4181): Other ways tapped while the email is checked. Not part of the repo.
import { test } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
test("jump", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await signinSetup(context, page, { size: { width: 412, height: 915 } }, { email: { status: 200, body: { ok: true, state: "password" }, delayMs: 1500 } } as never);
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with email" }).click();
  await page.getByLabel("Email", { exact: true }).fill("asha@example.com"); await page.evaluate(() => document.fonts.ready);
  await page.getByRole("button", { name: /Continue/ }).click(); await page.waitForTimeout(200);
  await page.screenshot({ path: "/home/claude/work/review/s005/005-jump-0-checking.png" });
  await page.getByRole("button", { name: "Other ways to sign in" }).click(); await page.waitForTimeout(500);
  await page.screenshot({ path: "/home/claude/work/review/s005/005-jump-1-welcome.png" });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: "/home/claude/work/review/s005/005-jump-2-password.png" });
  await context.close();
});
