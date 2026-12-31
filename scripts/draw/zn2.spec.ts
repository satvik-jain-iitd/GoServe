import { test } from "@playwright/test";
import { setup, order } from "/home/claude/goserve/app/tests/e2e/helpers";
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true, viewport: { width: 412, height: 915 } });
for (const [k, u] of [["health", "/health/"], ["ops", "/ops/"], ["console", "/console/"], ["styleguide", "/styleguide/"]]) test(k, async ({ page, context }) => { const net = await setup(context, page, [order("ready")]); (net.state as any).admin = true; await page.goto(u); await page.waitForTimeout(2500); await page.screenshot({ path: `/home/claude/work/review/zo/now-${k}.png` }); });
