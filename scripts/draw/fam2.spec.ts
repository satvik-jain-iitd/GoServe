// 23 Dec: thread c51d68fc (the welcome's Night does not shine), thread 3357ec32 (+91 with no X), thread 5b528395 (the code page after the wait). Live build, changed only for the picture.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
import { newWelcome, routeImgs } from "./newlook";
const OUT = "/home/claude/work/review/nw";
test.use({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
const Y = "#FFDE59";
const BASE = `.rv-bars i b { background: ${Y} !important }`;
const LOOK: Record<string, string> = {
  now: "/**/",
  n1: BASE + `.rv-row { border-color: ${Y} !important } .rv-row button { border-color: ${Y} !important } .rv-row button:not([data-main]) { color: ${Y} !important }`,
  n2: BASE + `.ui-welcome { --md-primary: ${Y}; --md-on-primary: #263528 } .rv-row, .rv-row button { border-color: ${Y} !important } .rv-row button:not([data-main]) { color: ${Y} !important } .ui-welcome .ui-ways .ui-btn[data-main] { background: ${Y} !important; color: #263528 !important; box-shadow: none !important; border-color: ${Y} !important }`,
};
LOOK.n3 = LOOK.n2 + `main.ui-welcome { position: relative; isolation: isolate } .rv-panel { position: absolute; left: 0; right: 0; top: 0; z-index: -1; background: #1C2740; border-radius: 0 0 20px 20px } .ui-welcome .ui-slip, .ui-welcome .ui-slip-body { background: transparent !important; border: 0 !important; box-shadow: none !important } .ui-welcome .ui-slip::before, .ui-welcome .ui-slip::after { display: none !important } .rv-stage { box-shadow: 0 10px 34px rgba(255,190,70,.22) }`;
LOOK.d3 = LOOK.n3.replace("#1C2740", "#45654E").replaceAll(`--md-primary: ${Y}; --md-on-primary: #263528`, "").replace(/\.rv-row, \.rv-row button \{[^}]*\}[^}]*\}[^}]*\}/, "") + ` body, main.ui-welcome, .ui-app { background: #fff !important } .ui-welcome-title { color: #fff !important }   .ui-welcome-sub, .ui-welcome-kicker { color: rgba(255,255,255,.88) !important } .rv-stage { box-shadow: 0 10px 28px rgba(38,53,40,.22) }`;
const open = async (page: Page, context: BrowserContext, night: boolean, n: 1 | 3, look: string, size: { width: number; height: number }) => {
  if (night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  if (look !== "now") await context.route("**/brand/lockup*.png", (r) => (night || look === "d3") ? r.fulfill({ path: `${OUT}/lockup-${night ? "night" : "white"}-yellow.png`, contentType: "image/png" }) : r.fallback());
  await routeImgs(context); await signinSetup(context, page, { email: n === 3, size }); await page.goto("/customer/");
  await expect(page.getByRole("button", { name: "Continue with mobile" })).toBeVisible(); await expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10000 }); await page.waitForTimeout(300);
  if (n > 1) await page.evaluate(() => { const box = document.querySelector(".ui-welcome .ui-ways") as HTMLElement; const bs = [...box.querySelectorAll<HTMLElement>("button")]; const row = document.createElement("div"); row.className = "rv-row"; row.style.cssText = "display:flex;gap:0;width:100%;height:56px;box-sizing:border-box;border:1px solid var(--md-primary);border-radius:6px;overflow:hidden"; if (bs.length === 3) bs.splice(0, 3, bs[0], bs[2], bs[1]);
    for (const b of bs) { const full = b.textContent!.trim(); b.setAttribute("aria-label", full); const g = /Google/.test(full); if (/mobile/.test(full)) b.dataset.main = "1"; const svg = b.querySelector("svg, img") as HTMLElement; Object.assign(svg.style, { width: "28px", height: "28px", flex: "none", margin: "0", position: "static" }); if (!g) Object.assign(svg.style, { fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" });
      b.replaceChildren(svg); b.style.cssText = "flex:1 1 0;min-width:0;width:auto;height:100%;min-height:0;padding:0;display:flex;align-items:center;justify-content:center;margin:0;border:0;border-radius:0;box-shadow:none" + (row.children.length ? ";border-left:1px solid var(--md-primary)" : ""); row.append(b); }
    box.replaceChildren(row); });
  else await page.evaluate(() => { for (const b of document.querySelectorAll<HTMLElement>(".ui-welcome .ui-ways button")) if (/mobile/.test(b.textContent || "")) b.dataset.main = "1"; });
  await page.addStyleTag({ content: LOOK[look] }); await newWelcome(page, { ways: n === 1 ? "mobile" : "keep", t: 1.0 });
  if (look.endsWith("3")) await page.evaluate(() => { const m = document.querySelector("main.ui-welcome") as HTMLElement; const r = document.querySelector(".rv-stage")!.getBoundingClientRect(), b = m.getBoundingClientRect(); const d = document.createElement("div"); d.className = "rv-panel"; d.style.height = `${r.top - b.top + r.height * 0.42}px`; m.prepend(d);
    for (const e of [document.querySelector(".ui-slip")!, ...document.querySelectorAll(".ui-slip *")] as HTMLElement[]) if (!e.closest(".rv-stage, .ui-ways") && e.tagName !== "BUTTON") { e.style.setProperty("background", "transparent", "important"); e.style.setProperty("box-shadow", "none", "important"); e.style.setProperty("border-color", "transparent", "important"); if (e.tagName.toLowerCase() === "svg") e.style.display = "none"; } });
  await page.waitForTimeout(350);
};

const FAM = ` .rv-stage { border-radius: 10px !important } .rv-bars { top: auto !important; bottom: 12px !important } .rv-bars i b { background: #FFDE59 !important } .rv-cap { padding-bottom: 28px !important } .ui-welcome .ui-slip { margin-left: 0 !important; margin-right: 0 !important; width: auto !important; max-width: none !important } .ui-welcome .ui-slip-body { padding-left: 0 !important; padding-right: 0 !important }`;
const S = { width: 412, height: 915 };
for (const [n, night, ways, look, size] of [["w-n", true, 1, "n3", S], ["w-n3", true, 3, "n3", S], ["w-d", false, 1, "d3", S], ["w-d3", false, 3, "d3", S], ["w-360", true, 1, "n3", { width: 360, height: 640 }]] as const) test(n, async ({ page, context }) => { await open(page, context, night, ways as 1 | 3, look, size as typeof S); await page.addStyleTag({ content: FAM });
  await page.evaluate(() => { const r = document.querySelector(".rv-stage")!.getBoundingClientRect(), m = document.querySelector("main.ui-welcome")!.getBoundingClientRect(); (document.querySelector(".rv-panel") as HTMLElement).style.height = `${r.top - m.top + r.height * 0.42}px`; const p = document.querySelector(".rv-panel") as HTMLElement; p.style.left = `${-m.left}px`; p.style.right = `${m.right - innerWidth}px`; }); await page.waitForTimeout(250);
  console.log("KM", n, await page.evaluate(() => JSON.stringify([".rv-stage", ".ui-ways", ".rv-row", ".ui-welcome .ui-slip", "main.ui-welcome"].map((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [q, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })))); await page.screenshot({ path: `${OUT}/fam-${n}.png` }); });
