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
LOOK.n3 = LOOK.n2 + `main.ui-welcome { position: relative; isolation: isolate } .rv-panel { position: absolute; left: 0; right: 0; top: 0; z-index: -1; background: #1C2740; border-radius: 0 0 28px 28px } .ui-welcome .ui-slip, .ui-welcome .ui-slip-body { background: transparent !important; border: 0 !important; box-shadow: none !important } .ui-welcome .ui-slip::before, .ui-welcome .ui-slip::after { display: none !important } .rv-stage { box-shadow: 0 10px 34px rgba(255,190,70,.22) }`;
LOOK.d3 = LOOK.n3.replace("#1C2740", "#45654E").replaceAll(`--md-primary: ${Y}; --md-on-primary: #263528`, "").replace(/\.rv-row, \.rv-row button \{[^}]*\}[^}]*\}[^}]*\}/, "") + ` body, main.ui-welcome, .ui-app { background: #fff !important } .ui-welcome-title { color: #fff !important }   .ui-welcome-sub, .ui-welcome-kicker { color: rgba(255,255,255,.88) !important } .rv-stage { box-shadow: 0 10px 28px rgba(38,53,40,.22) }`;
const open = async (page: Page, context: BrowserContext, night: boolean, n: 1 | 3, look: string, size: { width: number; height: number }) => {
  if (night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  if (look !== "now") await context.route("**/brand/lockup*.png", (r) => (night || look === "d3") ? r.fulfill({ path: `${OUT}/lockup-night-yellow.png`, contentType: "image/png" }) : r.fallback());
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
const S = { width: 412, height: 915 };
for (const l of ["now", "n1", "n2", "n3"]) for (const n of [1, 3] as const) test(`${l} ${n}`, async ({ page, context }) => { await open(page, context, true, n, l, S); await page.screenshot({ path: `${OUT}/${l}-${n}.png` }); });
test("d3", async ({ page, context }) => { await open(page, context, false, 1, "d3", S); await page.screenshot({ path: `${OUT}/d3-1.png` }); });

// ---- SCREEN-003: +91 fixed in the field, nothing at its end (his word) ----
const toNumber = async (page: Page, context: BrowserContext, night: boolean, size = S) => { if (night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  await signinSetup(context, page, { size } as never, {} as never); await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with mobile" }).click(); await page.getByLabel("Mobile").fill("9876543210"); await page.waitForTimeout(300); };
test("x91", async ({ page, context }) => { await toNumber(page, context, false);
  await page.evaluate(() => { const i = document.getElementById("otp-phone") as HTMLInputElement; const r = i.getBoundingClientRect(); i.style.paddingLeft = "64px"; const pre = document.createElement("span"); pre.textContent = "+91"; pre.style.cssText = `position:fixed;left:${r.left + 1}px;top:${r.top + 9}px;height:${r.height - 18}px;width:50px;display:flex;align-items:center;justify-content:center;font-family:var(--gs-font-mono);font-size:16px;color:var(--gs-text-muted);border-right:1px solid var(--md-outline)`; document.body.append(pre); for (const b of document.querySelectorAll<HTMLElement>("button")) if (/Other ways/.test(b.textContent || "")) b.remove(); });
  await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/x91.png` }); });
// ---- SCREEN-004: the code page. Change sits beside the number; under the boxes one centred thing at a time ----
const code = (page: Page, state: string) => page.evaluate((state) => {
  const row = document.querySelector<HTMLElement>(".ui-code-row")!, sub = document.querySelector<HTMLElement>(".ui-welcome-sub")!; const change = row.querySelector<HTMLElement>("button")!;
  change.textContent = "Change"; change.style.cssText = "display:inline-flex;align-items:center;min-height:48px;margin:-16px 0 -16px 10px;padding:0 4px;font-weight:700"; sub.append(change); sub.style.cssText += ";display:flex;align-items:center;justify-content:center";
  row.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:12px;margin-top:12px;width:100%";
  const say = (t: string) => { const p = document.createElement("p"); p.textContent = t; p.style.cssText = "margin:0;font-size:15px;line-height:20px;color:var(--gs-text-muted);text-align:center"; return p; };
  if (state === "wait") { row.replaceChildren(say("Resend code in 30 sec")); return; }
  const bar = document.createElement("div"); bar.style.cssText = "display:flex;width:100%;height:52px;box-sizing:border-box;border:1px solid var(--md-primary);border-radius:6px;overflow:hidden";
  const svg = (d: string) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="flex:none;fill:none;stroke:currentColor">${d}</svg>`;
  [["Resend code", svg('<path d="M4 5.5h16v11H10l-4.5 3.5v-3.5H4z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>')], ["Get a call", svg('<path d="M6.2 4h3l1.5 4-2 1.5a11 11 0 0 0 5.8 5.8l1.5-2 4 1.5v3a1.8 1.8 0 0 1-2 1.8A15.5 15.5 0 0 1 4.4 6 1.8 1.8 0 0 1 6.2 4z"/>')]].forEach(([t, i], k) => { const b = document.createElement("button"); b.type = "button"; b.innerHTML = `${i}<span>${t}</span>`; b.style.cssText = "flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;gap:10px;border:0;background:transparent;color:var(--md-primary);font:inherit;font-size:16px;font-weight:700" + (k ? ";border-left:1px solid var(--md-primary)" : ""); bar.append(b); });
  row.replaceChildren(say("No code yet?"), bar);
}, state);
for (const [n, st, night, size] of [["code-wait", "wait", false, S], ["code-after", "after", false, S], ["code-night", "after", true, S], ["code-360", "after", false, { width: 360, height: 640 }]] as const) test(n, async ({ page, context }) => { await toNumber(page, context, night, size as typeof S);
  await page.getByRole("button", { name: "Send code" }).click(); await page.getByRole("heading", { name: "Enter the 6 digit code" }).waitFor(); await page.waitForTimeout(500); await code(page, st); await page.waitForTimeout(250);
  console.log("NW", n, await page.evaluate(() => { const g = (s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }; return JSON.stringify({ boxes: g(".otp-boxes"), row: g(".ui-code-row"), verify: g(".ui-ways-end") }); })); await page.screenshot({ path: `${OUT}/${n}.png` }); });
