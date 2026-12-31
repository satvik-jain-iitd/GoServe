// SCREEN-002 Welcome (sign in): pictures and measured facts from the UNTOUCHED build (:4181). Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { setup } from "/home/claude/work/app-asis/tests/e2e/helpers";
import { signinSetup } from "/home/claude/work/app-asis/tests/e2e/signin-steps";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s002"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
type Opt = { w?: number; h?: number; night?: boolean; reduce?: boolean };
const ctx = (browser: Browser, o: Opt = {}) => browser.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181", reducedMotion: o.reduce ? "reduce" : "no-preference", isMobile: true, hasTouch: true });
// The four sets of ways the switches allow. a: Google only (the repo says production shows this). b: Google and mobile. c: email, Google, mobile. d: email and Google.
const WAYS: Record<string, { email: boolean; mobile: boolean }> = { a: { email: false, mobile: false }, b: { email: false, mobile: true }, c: { email: true, mobile: true }, d: { email: true, mobile: false } };
async function open(context: BrowserContext, page: Page, st: string, o: Opt = {}) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  const s = await signinSetup(context, page, { ...WAYS[st], size: { width: o.w ?? 412, height: o.h ?? 915 } });
  return s;
}
const whole = async (page: Page) => { await page.waitForSelector(".ui-thali img", { state: "attached", timeout: 8000 }); await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>(".ui-thali img")].every((i) => i.complete && i.naturalWidth > 0)); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.getAnimations().forEach((a) => { if (((a as CSSAnimation).animationName ?? "").startsWith("gs-th-")) { a.pause(); a.currentTime = 3200; } })); await page.waitForTimeout(120); };   // the thali's loop, held where it is whole

const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] => { for (let n: Element | null = e; n; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return [255, 255, 255]; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const box = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const text = (e: Element | null) => { if (!e) return null; const cs = getComputedStyle(e); const fg = rgb(cs.color)!.c; const bg = bgOf(e);
    return { words: (e.textContent || "").trim(), box: box(e), size: cs.fontSize, weight: cs.fontWeight, family: cs.fontFamily.split(",")[0].replace(/"/g, ""), line: cs.lineHeight, color: cs.color, on: `rgb(${bg.join(", ")})`, contrast: ratio(fg, bg) }; };
  const q = (s: string) => document.querySelector(s);
  const root = q("main.ui-welcome") as HTMLElement;
  const buttons = [...document.querySelectorAll<HTMLElement>("main.ui-welcome button")].map((b) => { const cs = getComputedStyle(b); const bg = rgb(cs.backgroundColor)!; const under = bgOf(b.parentElement); const fill = bg.a > 0.99 ? bg.c : under; const edge = rgb(cs.borderTopColor)!;
    return { words: (b.textContent || "").trim(), box: box(b), filled: bg.a > 0.99, size: cs.fontSize, weight: cs.fontWeight, textContrast: ratio(rgb(cs.color)!.c, fill), edgeWidth: cs.borderTopWidth, edgeContrast: bg.a > 0.99 ? ratio(fill, under) : ratio(edge.c, under), radius: cs.borderRadius, disabled: (b as HTMLButtonElement).disabled, busy: b.getAttribute("aria-busy") }; });
  const links = [...document.querySelectorAll<HTMLElement>("main.ui-welcome a")].map((a) => ({ ...text(a), href: a.getAttribute("href"), underline: getComputedStyle(a).textDecorationLine }));
  const slip = q(".ui-slip") as HTMLElement; const scs = getComputedStyle(slip);
  return {
    viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme, title: document.title, lang: document.documentElement.lang, metaViewport: document.querySelector('meta[name="viewport"]')?.getAttribute("content"),
    scroll: { client: root.clientHeight, content: root.scrollHeight, scrolls: root.scrollHeight > root.clientHeight + 1 }, page: getComputedStyle(root).backgroundColor,
    name: { box: box(q("main.ui-welcome header img.ui-lockup")), alt: q("main.ui-welcome header img.ui-lockup")?.getAttribute("alt") }, zigzag: getComputedStyle(q(".ui-zigzag")!).visibility,
    kicker: text(q(".ui-welcome-kicker")), card: { box: box(slip), fill: scs.backgroundColor, edge: scs.borderRightColor, edgeContrast: ratio(rgb(scs.borderRightColor)!.c, rgb(getComputedStyle(root).backgroundColor)!.c), label: slip.getAttribute("aria-label") },
    heading: text(q(".ui-welcome-title")), sub: text(q(".ui-welcome-sub")), thali: { box: box(q(".ui-thali")), alt: q(".ui-thali img.p")?.getAttribute("alt"), layers: document.querySelectorAll(".ui-thali img").length },
    terms: text(q(".ui-welcome-terms")), links, buttons, gapButtons: buttons.length > 1 ? Math.round((buttons[1].box![1] - (buttons[0].box![1] + buttons[0].box![3])) * 10) / 10 : null,
    headings: [...document.querySelectorAll("h1, h2, h3")].map((h) => `${h.tagName}:${(h.textContent || "").trim() || (h.querySelector("img")?.getAttribute("alt") ?? "")}`),
    alerts: [...document.querySelectorAll('[role="alert"]')].map((a) => (a.textContent || "").trim()),
    moving: document.getAnimations().map((a) => { const t = (a.effect as KeyframeEffect).getComputedTiming(); return `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty} ${t.duration} ms ${t.iterations === Infinity ? "for ever" : "x" + t.iterations}`; }),
  };
});

for (const st of ["a", "b", "c", "d"]) test(`state ${st} day 412`, async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, st);
  await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await whole(page);
  facts[`002${st}`] = await measure(page); await page.screenshot({ path: `${OUT}/002${st}-day-412.png` }); save(); await context.close();
});
for (const [st, name, o] of [["a", "night-412", { night: true }], ["c", "night-412", { night: true }], ["a", "day-390", { w: 390, h: 844 }], ["c", "day-390", { w: 390, h: 844 }], ["a", "day-360", { w: 360, h: 780 }], ["c", "day-360", { w: 360, h: 780 }],
  ["c", "day-360x640", { w: 360, h: 640 }], ["a", "day-360x640", { w: 360, h: 640 }], ["c", "reduced-412", { reduce: true }], ["c", "land-844x390", { w: 844, h: 390 }]] as const) test(`state ${st} ${name}`, async ({ browser }) => {
  const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, st, o as Opt);
  await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await whole(page);
  facts[`002${st}-${name}`] = await measure(page); await page.screenshot({ path: `${OUT}/002${st}-${name}.png` });
  if (name === "day-360x640" || name === "land-844x390") { await page.evaluate(() => document.querySelector("main.ui-welcome")!.scrollTo(0, 99999)); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/002${st}-${name}-end.png` }); }
  save(); await context.close();
});

test("keyboard order and focus ring (state c)", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181" }); const page = await context.newPage(); await open(context, page, "c");
  await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await whole(page); const order: unknown[] = [];
  for (let i = 0; i < 7; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => { const a = document.activeElement as HTMLElement; const cs = getComputedStyle(a); return { tag: a.tagName, words: (a.textContent || "").trim().slice(0, 40), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} offset ${cs.outlineOffset}` }; })); if (i === 2) await page.screenshot({ path: `${OUT}/002c-focus.png` }); }
  facts.keyboard = order; save(); await context.close();
});

test("offline tap on Google (states a and c)", async ({ browser }) => {
  for (const st of ["a", "c"]) { const context = await ctx(browser); const page = await context.newPage(); await open(context, page, st);
    await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await whole(page); const before = await measure(page);
    await context.setOffline(true); await page.getByRole("button", { name: "Continue with Google" }).click(); await page.getByRole("alert").waitFor(); await whole(page); const after = await measure(page);
    const alert = await page.evaluate(() => { const a = document.querySelector('main.ui-welcome [role="alert"]') as HTMLElement; const cs = getComputedStyle(a); const r = a.getBoundingClientRect(); return { words: a.textContent, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], size: cs.fontSize, color: cs.color, align: cs.textAlign, cls: a.className }; });
    facts[`offline-${st}`] = { alert, buttonsBefore: before.buttons.map((b) => b.box), buttonsAfter: after.buttons.map((b) => b.box), thaliBefore: before.thali.box, thaliAfter: after.thali.box, termsBefore: before.terms?.box, termsAfter: after.terms?.box };
    await page.screenshot({ path: `${OUT}/002${st}-offline-tap.png` }); save(); await context.close(); }
});

test("Google comes back with an error (states a and c)", async ({ browser }) => {
  for (const st of ["a", "c"]) { const context = await ctx(browser); const page = await context.newPage(); await open(context, page, st);
    await page.goto("/customer/?error=access_denied&error_code=access_denied&error_description=The+user+denied+access"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await whole(page);
    const m = await measure(page); facts[`google-error-${st}`] = { alerts: m.alerts, url: page.url(), buttons: m.buttons.map((b) => b.box) }; await page.screenshot({ path: `${OUT}/002${st}-google-error.png` }); save(); await context.close(); }
});

test("a slow line after the tap on Google (state a)", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, "a"); const hits: number[] = []; let t0 = 0;
  await context.route(/test\.supabase\.co\/auth\/v1\/authorize/, async (r) => { hits.push(Date.now() - t0); await new Promise((res) => setTimeout(res, 6000)); return r.fulfill({ status: 200, contentType: "text/html", body: "<p>Google</p>" }); });
  await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await whole(page);
  const shot = async (name: string) => { const cdp = await context.newCDPSession(page); const r = await cdp.send("Page.captureScreenshot", { format: "png" }); await cdp.detach(); const b = Buffer.from(r.data, "base64"); fs.writeFileSync(`${OUT}/${name}.png`, b); return b; };
  const before = await shot("002a-slow-before"); t0 = Date.now();
  await page.getByRole("button", { name: "Continue with Google" }).tap(); await page.waitForTimeout(1500);
  const mid = await shot("002a-slow-1500");
  const state = await page.evaluate(() => { const b = document.querySelector('[data-testid="google-signin"]') as HTMLButtonElement; return { disabled: b.disabled, busy: b.getAttribute("aria-busy"), words: (b.textContent || "").trim(), statusNodes: document.querySelectorAll('[role="status"], [aria-busy="true"], .ui-wait').length, alerts: document.querySelectorAll('[role="alert"]').length }; });
  await page.getByRole("button", { name: "Continue with Google" }).tap({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(700);
  facts.slowTap = { samePicture: Buffer.compare(before, mid) === 0, state, authorizeRequestsIn2s: hits.length, at: hits }; save(); await context.close();
});

test("the sign-in is lost while the Bill is open (story 1586)", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); const net = await setup(context, page); await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Add Butter Chicken" }).click(); await page.getByRole("button", { name: /View bill/ }).click(); await page.getByLabel("Phone").fill("9876543210");
  await page.screenshot({ path: `${OUT}/lost-before.png` });
  net.state.anonymous = true;
  await page.evaluate(() => { localStorage.setItem("gs-device-user", "owner"); for (const k of Object.keys(localStorage)) if (k.startsWith("sb-")) localStorage.removeItem(k); });
  await page.getByRole("button", { name: /Place order/ }).click(); await page.getByRole("button", { name: "Continue with Google" }).waitFor(); await whole(page);
  const m = await measure(page); facts.lostLogin = { alerts: m.alerts, heading: m.heading?.words, sub: m.sub?.words, buttons: m.buttons.map((b) => b.words), words: await page.evaluate(() => (document.querySelector("main.ui-welcome") as HTMLElement).innerText.replace(/\s+/g, " ").trim()), draftKept: await page.evaluate(() => !!localStorage.getItem("gs-draft")) };
  await page.screenshot({ path: `${OUT}/lost-wall.png` }); save(); await context.close();
});

test("text set larger in the browser (state c)", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, "c");
  await page.goto("/customer/"); await page.getByRole("heading", { name: "Sign in to start" }).waitFor(); await whole(page);
  const sizes = () => page.evaluate(() => [".ui-welcome-kicker", ".ui-welcome-title", ".ui-welcome-sub", ".ui-welcome-terms", "main.ui-welcome button"].map((s) => `${s} ${getComputedStyle(document.querySelector(s)!).fontSize}`));
  const before = await sizes(); await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; }); await page.waitForTimeout(150); const after = await sizes();
  facts.rootFont200 = { before, after, changed: before.filter((b, i) => b !== after[i]).length }; save(); await context.close();
});
