// Probe (QA 2, SCREEN-001): does the first open wait for slow thali pictures at each phone size? Logs what the welcome did, frame by frame.
import { test } from "@playwright/test";
import fs from "node:fs";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const out: Record<string, unknown> = {};
for (const [w, h, mobile] of [[390, 844, false], [412, 915, false], [412, 915, true], [360, 640, true]] as const) for (const late of [0, 2000]) test(`probe ${w}x${h} mobile=${mobile} late=${late}`, async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: mobile, hasTouch: mobile });
  const page = await c.newPage(); await signinSetup(c, page, { size: { width: w, height: h }, intro: true });
  if (late) await c.route("**/brand/thali/*.png", async (r) => { await new Promise((ok) => setTimeout(ok, late)); return r.fallback(); });
  await c.addInitScript(() => { const log: string[] = []; (window as any).__log = log; let last = ""; const t0 = performance.now();
    const tick = () => { const s = document.querySelector(".ui-start"); const wl = document.querySelector("main.ui-welcome"); const th = document.querySelector(".ui-thali");
      const k = `${s ? "start" + (s.classList.contains("first") ? ".first" : "") + (s.classList.contains("out") ? ".out" : "") : ""}|${wl ? "welcome:" + (wl.getAttribute("data-intro") ?? "-") + (wl.hasAttribute("data-card") ? "+card" : "") : ""}|thaliW=${th ? Math.round(th.getBoundingClientRect().width) : "-"}`;
      if (k !== last) { log.push(`${Math.round(performance.now() - t0)} ${k}`); last = k; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  await page.goto("/customer/"); await page.waitForTimeout(7000);
  out[`${w}x${h} m=${mobile} late=${late}`] = { log: await page.evaluate(() => (window as any).__log), seen: await page.evaluate(() => localStorage.getItem("gs_intro_seen")) };
  fs.writeFileSync("/home/claude/work/review/q001/probe.json", JSON.stringify(Object.assign(fs.existsSync("/home/claude/work/review/q001/probe.json") ? JSON.parse(fs.readFileSync("/home/claude/work/review/q001/probe.json", "utf8")) : {}, out), null, 1));
  await c.close();
});
