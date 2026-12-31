// QA 2, SCREEN-001: the first open filmed as a person sees it (real time, video), at both phone sizes, and the true end state at 2x.
import { test } from "@playwright/test";
import fs from "node:fs";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/q001/film"; fs.mkdirSync(OUT, { recursive: true });
for (const [w, h] of [[360, 640], [412, 915]] as const) test(`film first open ${w}`, async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true, recordVideo: { dir: `${OUT}/v${w}`, size: { width: w, height: h } } });
  const born = Date.now(); const page = await c.newPage(); await signinSetup(c, page, { size: { width: w, height: h }, intro: true });
  await c.addInitScript(() => { const log: string[] = []; (window as any).__log = log; let last = "";
    const tick = () => { const wl = document.querySelector("main.ui-welcome"); const s = document.querySelector(".ui-start"); const k = `${s ? "start" : ""}|${wl ? (wl.getAttribute("data-intro") ?? "end") + (wl.hasAttribute("data-card") ? "+card" : "") : ""}`;
      if (k !== last) { log.push(`${Date.now()} ${k}`); last = k; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const nav = Date.now(); await page.goto("/customer/"); await page.waitForTimeout(7000);
  await page.screenshot({ path: `${OUT}/end-${w}.png` });
  fs.writeFileSync(`${OUT}/log-${w}.json`, JSON.stringify({ born, nav, log: await page.evaluate(() => (window as any).__log) }, null, 1));
  await c.close();
});
