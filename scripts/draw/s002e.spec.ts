// SCREEN-002, card CR-0007, current picture: state c, 1.5 s after a tap on Google with Google's page held back. Untouched build.
import { test } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
test("state c after the tap", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true, reducedMotion: "reduce" /* the thali stands still, so the two pictures can be compared */ }); const page = await context.newPage();
  await signinSetup(context, page, { size: { width: 412, height: 915 } });
  await context.route(/test\.supabase\.co\/auth\/v1\/authorize/, async (r) => { await new Promise((res) => setTimeout(res, 6000)); return r.fulfill({ status: 200, contentType: "text/html", body: "<p>Google</p>" }); });
  await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".ui-thali img")].every((i) => i.complete && i.naturalWidth > 0));
  await page.evaluate(() => document.getAnimations().forEach((a) => { if (((a as CSSAnimation).animationName ?? "").startsWith("gs-th-")) { a.pause(); a.currentTime = 3200; } })); await page.waitForTimeout(150);
  const shot = async (name: string) => { const cdp = await context.newCDPSession(page); const r = await cdp.send("Page.captureScreenshot", { format: "png" }); await cdp.detach(); fs.writeFileSync(`/home/claude/work/review/s002/${name}.png`, Buffer.from(r.data, "base64")); };
  await shot("002c-slow-before"); await page.getByRole("button", { name: "Continue with Google" }).tap(); await page.waitForTimeout(1500); await shot("002c-slow-1500"); await context.close();
});
