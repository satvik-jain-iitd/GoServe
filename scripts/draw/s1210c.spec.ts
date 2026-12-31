// As-built pictures of CR-0017 to CR-0023 and CR-0025 from the audit-fixes build (commit 8028c40), served on :4180. 412 x 915 at 2x (CR-0025: 360 x 640).
import { test, expect, type Browser, type Page } from "@playwright/test";
import fs from "node:fs";
import { signinSetup, slip, toEmail, toMobile } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { STEPS } from "/home/claude/goserve/app/tests/e2e/screensSteps";
const OUT = "/home/claude/work/review/s1210/built"; fs.mkdirSync(OUT, { recursive: true });
const ctx = (b: Browser, w = 412, h = 915) => b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const clipAround = async (page: Page, sel: string) => { const r = (await page.locator(sel).first().boundingBox())!; const y = Math.max(0, Math.round(r.y - 150)); return { x: 0, y, width: 412, height: 260 }; };
const shot = async (page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }) => { await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}/${name}.png`, clip, animations: "disabled" }); };
async function toPassword(page: Page) {
  await toEmail(page); await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com"); await slip(page).getByRole("button", { name: "Continue" }).click();
  await expect(slip(page).getByRole("heading", { name: "Set a password" })).toBeVisible();
}
test("sign-in as built", async ({ browser }) => {
  let c = await ctx(browser); let page = await c.newPage(); await signinSetup(c, page, { size: { width: 412, height: 915 } });
  await toEmail(page); await shot(page, "CR-0017-built", await clipAround(page, ".otp-box"));
  await toMobile(page); await shot(page, "CR-0017-built-number", await clipAround(page, ".otp-box"));
  await toEmail(page); await slip(page).getByLabel("Email", { exact: true }).fill("asha@example"); await slip(page).locator(".ui-welcome-title").click();
  await shot(page, "CR-0018-built", await clipAround(page, ".otp-box"));
  await toPassword(page); await shot(page, "CR-0020-built", await clipAround(page, ".otp-box"));
  await shot(page, "CR-0023-built");
  // CR-0021: the touch areas drawn for the picture only, as dashed boxes over Show and Change email
  await slip(page).getByLabel("Password", { exact: true }).fill("secret-pass");
  await page.addStyleTag({ content: ".ui-pw-show::after, .ui-signin-step .ui-code-row .ui-link::after { outline: 1px dashed #b45309; }" });
  await shot(page, "CR-0021-built", await clipAround(page, ".otp-box"));
  await c.close();
  c = await ctx(browser); page = await c.newPage(); await signinSetup(c, page, { size: { width: 412, height: 915 } }, { email: { status: 200, body: { ok: true, state: "new" }, delayMs: 4000 } });
  await toEmail(page); await slip(page).getByLabel("Email", { exact: true }).fill("asha@example.com"); await slip(page).getByRole("button", { name: "Continue" }).click();
  await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/CR-0019-built.png` }); await c.close();
  c = await ctx(browser); page = await c.newPage(); await signinSetup(c, page, { size: { width: 412, height: 915 } }, { signup: { status: 200, body: { ok: true, signed_in: true }, delayMs: 4000 } });
  await toPassword(page); await slip(page).getByLabel("Password", { exact: true }).fill("secret-pass"); await slip(page).getByRole("button", { name: "Continue" }).click();
  await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/CR-0022-built.png` }); await c.close();
});
test("CR-0025 as built", async ({ browser }) => {
  const c = await ctx(browser, 360, 640); const page = await c.newPage();
  await STEPS["bill-kitchen-changed"](c, page, "/customer/"); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/CR-0025-built.png`, animations: "disabled" }); await c.close();
});
