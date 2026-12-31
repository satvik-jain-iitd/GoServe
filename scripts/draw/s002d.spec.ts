// SCREEN-002, round 2: expected pictures for the change cards. The UNTOUCHED build with a throwaway change made in the page, for the picture only.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s002/exp"; fs.mkdirSync(OUT, { recursive: true }); const F = "/home/claude/work/review/s002/facts.json";
const put = (k: string, v: unknown) => { const f = JSON.parse(fs.readFileSync(F, "utf8")); f[k] = v; fs.writeFileSync(F, JSON.stringify(f, null, 1)); console.log(k, JSON.stringify(v)); };
const WAYS: Record<string, { email: boolean; mobile: boolean }> = { a: { email: false, mobile: false }, c: { email: true, mobile: true } };
const ctx = (browser: Browser, w = 412, h = 915) => browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", isMobile: true, hasTouch: true });
async function open(context: BrowserContext, page: Page, st: string, w = 412, h = 915) { await signinSetup(context, page, { ...WAYS[st], size: { width: w, height: h } }); await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await whole(page); }
const whole = async (page: Page) => { await page.waitForSelector(".ui-thali img", { state: "attached" }); await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".ui-thali img")].every((i) => i.complete && i.naturalWidth > 0)); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.getAnimations().forEach((a) => { if (((a as CSSAnimation).animationName ?? "").startsWith("gs-th-")) { a.pause(); a.currentTime = 3200; } })); await page.waitForTimeout(120); };
const boxes = (page: Page) => page.evaluate(() => { const b = (s: string) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; });
  const root = document.querySelector("main.ui-welcome")!; const a = document.querySelector('main.ui-welcome [role="alert"]') as HTMLElement | null; const cs = a ? getComputedStyle(a) : null;
  return { buttons: b("main.ui-welcome button"), terms: b(".ui-welcome-terms")[0], thali: b(".ui-thali")[0], alert: a ? { box: b('main.ui-welcome [role="alert"]')[0], words: a.textContent, size: cs!.fontSize, color: cs!.color, align: cs!.textAlign, weight: cs!.fontWeight } : null, scrolls: root.scrollHeight > root.clientHeight + 1 }; });

// CR-0008: the error line sits centred above the Terms line, in the error style. Nothing else is changed.
const moveLine = (page: Page, words?: string) => page.evaluate((w) => { const a = document.querySelector('main.ui-welcome [role="alert"]') as HTMLElement; const t = document.querySelector(".ui-welcome-terms")!; a.classList.add("ui-field-error"); if (w) a.textContent = w; t.parentElement!.insertBefore(a, t); }, words);
for (const [st, w, h] of [["c", 412, 915], ["a", 412, 915], ["c", 360, 780], ["c", 360, 640]] as const) test(`error line above the Terms line, state ${st} ${w}x${h}`, async ({ browser }) => {
  const context = await ctx(browser, w, h); const page = await context.newPage(); await open(context, page, st, w, h); const before = await boxes(page);
  await context.setOffline(true); await page.getByRole("button", { name: "Continue with Google" }).click(); await page.getByRole("alert").waitFor(); await whole(page); const today = await boxes(page);
  await moveLine(page); await whole(page); const after = await boxes(page); await page.screenshot({ path: `${OUT}/line-${st}-${w}x${h}.png` });
  if (st === "c" && w === 412) { await moveLine(page, "Could not sign in with Google. Try again."); await whole(page); await page.screenshot({ path: `${OUT}/line-c-google-failed.png` }); }
  put(`exp-line-${st}-${w}x${h}`, { buttonsBefore: before.buttons.map((b) => b[1]), buttonsToday: today.buttons.map((b) => b[1]), buttonsExpected: after.buttons.map((b) => b[1]), termsBefore: before.terms[1], termsExpected: after.terms[1], thaliBefore: before.thali, thaliExpected: after.thali, alert: after.alert, scrolls: after.scrolls });
  await context.close();
});

// CR-0007: the tapped button shows a wave until the page leaves; the other buttons and links wait. Two styles of wave.
const CSS = `
[data-rv-busy] { position: relative; }
.rv-wave { position: absolute; right: 18px; top: 50%; margin-top: -6px; width: 28px; height: 12px; display: flex; align-items: center; justify-content: space-between; overflow: hidden; color: inherit; }
.rv-wave.dots i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; animation: rv-dot 900ms ease-in-out infinite; }
.rv-wave.dots i:nth-child(2) { animation-delay: 150ms; } .rv-wave.dots i:nth-child(3) { animation-delay: 300ms; }
@keyframes rv-dot { 0%, 60%, 100% { transform: translateY(3px); } 30% { transform: translateY(-3px); } }
.rv-wave.line svg { flex: none; width: 56px; height: 12px; animation: rv-flow 900ms linear infinite; }
@keyframes rv-flow { from { transform: translateX(-14px); } to { transform: translateX(0); } }
[data-rv-wait] { opacity: 0.5; }`;
const busy = (page: Page, kind: "dots" | "line") => page.evaluate(({ css, kind }) => { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
  const g = document.querySelector('[data-testid="google-signin"]') as HTMLElement; g.setAttribute("data-rv-busy", ""); const m = document.createElement("span"); m.className = `rv-wave ${kind}`; m.setAttribute("aria-hidden", "true");
  m.innerHTML = kind === "dots" ? "<i></i><i></i><i></i>" : '<svg viewBox="0 0 56 12"><path d="M0 6 q3.5 -6 7 0 t7 0 t7 0 t7 0 t7 0 t7 0 t7 0 t7 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'; g.appendChild(m);
  document.querySelectorAll("main.ui-welcome button, main.ui-welcome .ui-welcome-terms").forEach((e) => { if (e !== g) e.setAttribute("data-rv-wait", ""); }); }, { css: CSS, kind });
const seek = (page: Page, ms: number) => page.evaluate((t) => document.getAnimations().forEach((a) => { const n = (a as CSSAnimation).animationName ?? ""; if (n.startsWith("rv-")) { a.pause(); a.currentTime = t + ((a.effect as KeyframeEffect).getTiming().delay as number); } }), ms);
for (const kind of ["dots", "line"] as const) for (const st of ["c", "a"]) test(`busy wave ${kind}, state ${st}`, async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, st); const before = await boxes(page); await busy(page, kind); await whole(page);
  for (const t of [0, 225, 450, 675]) { await seek(page, t); await page.waitForTimeout(80); await page.screenshot({ path: `${OUT}/busy-${kind}-${st}-${String(t).padStart(3, "0")}.png` }); }
  const after = await boxes(page); const g = await page.evaluate(() => { const b = document.querySelector('[data-testid="google-signin"]')!; const w = b.querySelector(".rv-wave")!.getBoundingClientRect(); const r = b.getBoundingClientRect(); const words = b.querySelector("span:not(.ui-g-chip):not(.rv-wave)")!.getBoundingClientRect(); return { wave: [Math.round(w.x), Math.round(w.y), Math.round(w.width), Math.round(w.height)], gapWordsToWave: Math.round(w.x - words.right), fromRight: Math.round(r.right - w.right) }; });
  put(`exp-busy-${kind}-${st}`, { buttonsSame: JSON.stringify(before.buttons) === JSON.stringify(after.buttons), ...g }); await context.close();
});

test("the longest line of the Google button, above the Terms line (state c, 412 and 360x780)", async ({ browser }) => {
  for (const [w, h] of [[412, 915], [360, 780]] as const) { const context = await ctx(browser, w, h); const page = await context.newPage(); await open(context, page, "c", w, h); const before = await boxes(page);
    await context.setOffline(true); await page.getByRole("button", { name: "Continue with Google" }).click(); await page.getByRole("alert").waitFor();
    await moveLine(page, "There is no Google account on this phone. Continue with your mobile number instead."); await whole(page); const after = await boxes(page);
    await page.screenshot({ path: `${OUT}/line-c-longest-${w}.png` });
    put(`exp-line-longest-${w}`, { buttonsSame: JSON.stringify(before.buttons) === JSON.stringify(after.buttons), termsSame: before.terms[1] === after.terms[1], alert: after.alert!.box, thali: after.thali, scrolls: after.scrolls }); await context.close(); }
});
