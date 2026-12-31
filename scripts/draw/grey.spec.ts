// The grey buttons on the bill after the kitchen changed (owner, 10 Dec): measured on the untouched build, 360 x 640, Day and Night, at 2x.
import { test } from "@playwright/test";
import fs from "node:fs";
import { STEPS } from "/home/claude/work/app-asis/tests/e2e/screensSteps";
const OUT = "/home/claude/work/review/grey";
for (const theme of ["day", "night"]) test(`bill-kitchen-changed ${theme}`, async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
  if (theme === "night") await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  const page = await context.newPage();
  await STEPS["bill-kitchen-changed"](context, page, "/customer/"); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
  if (theme === "night") { await page.evaluate(() => document.documentElement.setAttribute("data-theme", "night")); await page.waitForTimeout(300); }
  await page.screenshot({ path: `${OUT}/bill-${theme}.png`, animations: "disabled" });
  const m = await page.evaluate(() => {
    const rgb = (s: string) => { const m = s.match(/[\d.]+/g)!.map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
    const bgOf = (e: Element | null): string => { for (let a = e; a; a = a.parentElement) { const c = getComputedStyle(a).backgroundColor; if (rgb(c).a > 0.01) return c; } return getComputedStyle(document.body).backgroundColor; };
    const btn = (t: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim().startsWith(t));
    const info = (b: HTMLElement | undefined) => { if (!b) return null; const cs = getComputedStyle(b); const r = b.getBoundingClientRect();
      return { rect: [r.x, r.y, r.width, r.height].map(Math.round), disabled: (b as HTMLButtonElement).disabled, cls: b.className, bg: cs.backgroundColor, color: cs.color, border: `${cs.borderTopWidth} ${cs.borderTopColor}`, shadow: cs.boxShadow, opacity: cs.opacity, font: `${cs.fontWeight} ${cs.fontSize}`, behind: bgOf(b.parentElement) }; };
    const card = btn("Take it out")?.closest("div[class]") as HTMLElement | null;
    return { fix: info(btn("Fix the bill first")), take: info(btn("Take it out")), card: card ? { cls: card.className, bg: getComputedStyle(card).backgroundColor, border: getComputedStyle(card).borderTopColor } : null,
      page: getComputedStyle(document.body).backgroundColor, outline: getComputedStyle(document.documentElement).getPropertyValue("--md-outline"), primary: getComputedStyle(document.documentElement).getPropertyValue("--md-primary") };
  });
  fs.writeFileSync(`${OUT}/bill-${theme}.json`, JSON.stringify(m, null, 1));
  // the proposal, for the picture only: the action that unblocks the bill is the filled main button; the waiting main button keeps its fill and words and shows a 1 px edge
  await page.addStyleTag({ content: `.ui-swap-actions .ui-btn.ghost { background: var(--md-primary); color: var(--md-on-primary); border-color: var(--md-primary); }
    .ui-btn:disabled:not(.danger-fill) { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--gs-disabled-text) 55%, transparent); }` });
  await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/bill-${theme}-exp.png`, animations: "disabled" });
  fs.writeFileSync(`${OUT}/bill-${theme}-exp.json`, JSON.stringify(await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim().startsWith("Take it out"))!; const cs = getComputedStyle(b); return { bg: cs.backgroundColor, color: cs.color }; })));
  await context.close();
});
