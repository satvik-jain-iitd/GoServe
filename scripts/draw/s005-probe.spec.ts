// SCREEN-005: two probes on the UNTOUCHED build (:4181): leaving the step while the email is checked, and editing it while checked. Not part of the repo.
import { test } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const F = "/home/claude/work/review/s005/probe.json"; const out: Record<string, unknown> = {};
test("probes", async ({ browser }) => {
  for (const how of ["other", "back", "edit"] as const) {
    const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const { c } = await signinSetup(context, page, { size: { width: 412, height: 915 } }, { email: { status: 200, body: { ok: true, state: "password" }, delayMs: 1500 } } as never);
    await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with email" }).click();
    await page.getByLabel("Email", { exact: true }).fill("asha@example.com"); await page.getByRole("button", { name: /Continue/ }).click(); await page.waitForTimeout(200);
    if (how === "other") await page.getByRole("button", { name: "Other ways to sign in" }).click();
    if (how === "back") await page.goBack();
    if (how === "edit") { await page.getByLabel("Email", { exact: true }).fill("ravi@example.com"); }
    await page.waitForTimeout(400); const mid = (await page.locator(".ui-welcome-title").first().textContent())?.trim();
    await page.waitForTimeout(1800); const end = (await page.locator(".ui-welcome-title").first().textContent())?.trim();
    const sub = (await page.locator(".ui-welcome-sub").first().textContent().catch(() => null))?.trim();
    out[how] = { titleJustAfter: mid, titleAfterAnswer: end, sub, asked: c.emails.map((e) => e.body.email) };
    if (how === "other") await page.screenshot({ path: "/home/claude/work/review/s005/005-probe-other.png" });
    await context.close();
  }
  // the number step: is the cursor in the field when it opens?
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
  const page = await context.newPage(); await signinSetup(context, page, { size: { width: 412, height: 915 } });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.waitForTimeout(300);
  out.numberStepFocus = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
  await context.close();
  fs.writeFileSync(F, JSON.stringify(out, null, 1));
});
