// SCREEN-002, card CR-0007, round 2: four more busy patterns for the tapped Google button. Untouched build; the pattern is added in the page for the pictures only.
import { test, type Page } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s002/exp2"; fs.mkdirSync(OUT, { recursive: true });
const CSS = `
[data-rv-busy] { position: relative; overflow: hidden; }
[data-rv-wait] { opacity: 0.5; }
/* C: a bar along the bottom edge fills from left to right, fast at first, then slower, toward 90 % */
.rv-c { position: absolute; left: 0; bottom: 0; height: 3px; width: 0; background: var(--md-primary); border-radius: 0 3px 3px 0; animation: rv-c 3000ms cubic-bezier(.1,.7,.3,1) forwards; }
@keyframes rv-c { to { width: 90%; } }
/* D: a short line runs around the button's edge */
.rv-d { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
.rv-d rect { fill: none; stroke: var(--md-primary); stroke-width: 2.5; stroke-linecap: round; animation: rv-d 1600ms linear infinite; }
@keyframes rv-d { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -780; } }
/* E: a soft band of light sweeps across the button */
.rv-e { position: absolute; top: 0; bottom: 0; left: 0; width: 45%; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--md-primary) 16%, transparent), transparent); animation: rv-e 1400ms ease-in-out infinite; }
@keyframes rv-e { from { transform: translateX(-110%); } to { transform: translateX(260%); } }
/* F: a turning arc round the G chip */
.rv-f { position: absolute; width: 40px; height: 40px; pointer-events: none; animation: rv-f 900ms linear infinite; }
.rv-f circle { fill: none; stroke: var(--md-primary); stroke-width: 2.5; stroke-linecap: round; stroke-dasharray: 30 200; }
@keyframes rv-f { to { transform: rotate(360deg); } }`;
async function setUp(page: Page, kind: string) {
  await page.evaluate(({ css, kind }) => { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
    const g = document.querySelector('[data-testid="google-signin"]') as HTMLElement; g.setAttribute("data-rv-busy", ""); const r = g.getBoundingClientRect();
    if (kind === "C") { const b = document.createElement("span"); b.className = "rv-c"; g.appendChild(b); }
    if (kind === "D") { const w = r.width, h = r.height; g.insertAdjacentHTML("beforeend", `<svg class="rv-d" viewBox="0 0 ${w} ${h}"><rect x="1.25" y="1.25" width="${w - 2.5}" height="${h - 2.5}" rx="6" pathLength="780" stroke-dasharray="110 670"/></svg>`); }
    if (kind === "E") { const b = document.createElement("span"); b.className = "rv-e"; g.appendChild(b); }
    if (kind === "F") { const chip = g.querySelector(".ui-g-chip")!.getBoundingClientRect(); const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "rv-f"); s.setAttribute("viewBox", "0 0 40 40");
      s.innerHTML = '<circle cx="20" cy="20" r="18.5"/>'; s.style.left = `${chip.left - r.left - 4}px`; s.style.top = `${chip.top - r.top - 4}px`; g.appendChild(s); }
    document.querySelectorAll("main.ui-welcome button, main.ui-welcome .ui-welcome-terms").forEach((e) => { if (e !== g) e.setAttribute("data-rv-wait", ""); }); }, { css: CSS, kind });
}
const seek = (page: Page, ms: number) => page.evaluate((t) => document.getAnimations().forEach((a) => { const n = (a as CSSAnimation).animationName ?? ""; if (n.startsWith("rv-")) { a.pause(); a.currentTime = t; } }), ms);
for (const kind of ["C", "D", "E", "F"]) test(`pattern ${kind}`, async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true }); const page = await context.newPage();
  await signinSetup(context, page, { size: { width: 412, height: 915 } }); await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".ui-thali img")].every((i) => i.complete && i.naturalWidth > 0)); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.getAnimations().forEach((a) => { if (((a as CSSAnimation).animationName ?? "").startsWith("gs-th-")) { a.pause(); a.currentTime = 3200; } }));
  await setUp(page, kind);
  for (const t of [150, 500, 1000, 2500]) { await seek(page, t); await page.waitForTimeout(80); await page.screenshot({ path: `${OUT}/${kind}-${String(t).padStart(4, "0")}.png` }); }
  await context.close();
});
