// SCREEN-005 cards: does the number step jump the same way (phone Back while the code is sent)? UNTOUCHED build (:4181). Not part of the repo.
import { test } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
test("number step back while sending", async ({ browser }) => {
  const out: Record<string, unknown> = {};
  for (const how of ["back", "other"] as const) {
    const context = await browser.newContext({ viewport: { width: 412, height: 915 }, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const { c } = await signinSetup(context, page, { size: { width: 412, height: 915 } }, { send: { status: 200, body: { ok: true, expires_in_s: 600 }, delayMs: 1500 } } as never);
    await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).click();
    await page.getByLabel("Mobile", { exact: true }).fill("9876543210"); await page.getByRole("button", { name: /Send/ }).click(); await page.waitForTimeout(200);
    if (how === "back") await page.goBack(); else await page.getByRole("button", { name: "Other ways to sign in" }).click();
    await page.waitForTimeout(400); const mid = (await page.locator(".ui-welcome-title").first().textContent())?.trim();
    await page.waitForTimeout(1800); const end = (await page.locator(".ui-welcome-title").first().textContent())?.trim();
    out[how] = { justAfter: mid, afterAnswer: end, sends: c.sends.length }; await context.close();
  }
  fs.writeFileSync("/home/claude/work/review/s005/probe2.json", JSON.stringify(out, null, 1));
});
