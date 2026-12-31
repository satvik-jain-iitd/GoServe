import { test } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
const OUT = "/home/claude/work/review/m013";
test("menu probe", async ({ browser }) => {
  const size = { width: 412, height: 915 };
  const c = await browser.newContext({ viewport: size, deviceScaleFactor: 1, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
  const page = await c.newPage(); await setup(c, page); await page.goto("/customer/");
  await page.getByRole("button", { name: /^Add / }).first().waitFor(); await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/probe.png` });
  const row = page.getByRole("button", { name: /^Add / }).nth(1);
  const html = await row.evaluate((b) => { let e: Element = b; for (let i = 0; i < 4 && e.parentElement; i++) e = e.parentElement; return e.outerHTML.slice(0, 2500); });
  fs.writeFileSync(`${OUT}/row.html`, html);
});
