import { test } from "@playwright/test";
import { STEPS } from "/home/claude/goserve/app/tests/e2e/screensSteps";
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true, viewport: { width: 412, height: 915 } });
for (const k of ["signin-email", "signin-password"]) test(k, async ({ page, context }) => { await STEPS[k](context, page, "/customer/"); await page.waitForTimeout(700); await page.screenshot({ path: `/home/claude/work/review/zm/now-${k}.png` }); });
