// SCREEN-001 round 2 (untouched build, :4181): a saved sign-in with the server out of reach, and the expected picture for the stalled check.
import { test, type Page } from "@playwright/test";
import { setup } from "/home/claude/work/app-asis/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s001"; const F = `${OUT}/facts4.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (browser: import("@playwright/test").Browser, w = 412, h = 915) => browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181" });
const seen = (page: Page) => page.evaluate(() => ({ wait: !!document.querySelector(".ui-wait"), offline: !!document.querySelector(".ui-offline-empty"), welcome: !!document.querySelector(".ui-welcome"), words: (document.body.innerText || "").replace(/\s+/g, " ").trim().slice(0, 160) }));
for (const [name, pats] of [["saved sign-in, sign-in server out of reach", ["**/auth/v1/**"]], ["saved sign-in, every server out of reach", ["**/auth/v1/**", "**/rest/v1/**", "**/functions/v1/**"]]] as const) {
  test(name, async ({ browser }) => {
    const context = await ctx(browser); const page = await context.newPage(); await setup(context, page, [], { pin: "110016" });
    await page.goto("/customer/"); await page.waitForTimeout(2500);
    const before = await seen(page);
    const saved = await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); if (!k) return null; try { const u = JSON.parse(localStorage.getItem(k) || "null")?.user; return u ? { guest: u.is_anonymous === true } : "no user"; } catch { return "unreadable"; } });
    const owner = await page.evaluate(() => ({ owner: !!localStorage.getItem("gs-device-user"), guest: localStorage.getItem("gs-device-guest") }));
    for (const p of pats) await page.route(p, (r) => r.abort("internetdisconnected"));
    await page.reload(); await page.waitForTimeout(700); const at07 = await seen(page); await page.waitForTimeout(5300); const at6 = await seen(page);
    const file = name.includes("every") ? "saved-allout.png" : "saved-authout.png"; await page.screenshot({ path: `${OUT}/${file}` });
    facts[name] = { before, saved, owner, at07, at6 }; save(); await context.close();
  });
}
for (const [name, w, h, night] of [["expected-stall-day-412", 412, 915, false], ["expected-stall-night-412", 412, 915, true], ["expected-stall-day-360", 360, 780, false]] as const) {
  test(name, async ({ browser }) => {
    const context = await ctx(browser, w, h); const page = await context.newPage(); await setup(context, page, [], { pin: "110016" });
    if (night) await page.addInitScript(() => localStorage.setItem("gs-theme", "night"));
    await page.route("**/auth/v1/user*", async () => { await new Promise(() => {}); });
    await page.goto("/customer/"); await page.waitForSelector(".ui-wait"); await page.waitForTimeout(4000);
    await page.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 0; }));
    await page.screenshot({ path: `${OUT}/${name.replace("expected", "current")}.png` });
    // For the picture only: the proposed line and button, drawn with the app's own styles (the no-internet screen's title, line and outline button).
    const box = await page.evaluate(() => {
      const b = document.createElement("div"); b.setAttribute("role", "alert"); b.id = "rv-sim";
      b.style.cssText = "position:fixed;left:0;right:0;top:calc(50% + 66px + 28px);z-index:6;display:flex;flex-direction:column;align-items:center;gap:20px;padding:0 28px;text-align:center;color:var(--md-on-surface)";
      b.innerHTML = '<div><p class="ui-offline-title">This is taking longer than usual.</p><p class="ui-offline-line">Check your network, then try again.</p></div><button type="button" class="ui-btn ghost">Try again</button>';
      document.body.appendChild(b);
      const r = (e: Element) => { const q = e.getBoundingClientRect(); return [Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)]; };
      const cs = (e: Element) => { const s = getComputedStyle(e); return { size: s.fontSize, weight: s.fontWeight, color: s.color, family: s.fontFamily.split(",")[0] }; };
      const [t, l, btn] = [b.querySelector(".ui-offline-title")!, b.querySelector(".ui-offline-line")!, b.querySelector("button")!];
      return { title: [r(t), cs(t)], line: [r(l), cs(l)], button: [r(btn), cs(btn), getComputedStyle(btn).borderColor], page: getComputedStyle(document.querySelector(".ui-wait")!).backgroundColor };
    });
    await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/${name}.png` });
    facts[name] = box; save(); await context.close();
  });
}
