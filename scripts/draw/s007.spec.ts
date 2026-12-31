// SCREEN-007 Order alerts ask: pictures and measured facts from the BUILT app (branch audit-fixes with CR-0026, served on :4180). Not part of the repo.
import { test, type Page, type BrowserContext, type Browser } from "@playwright/test";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s007"; fs.mkdirSync(OUT, { recursive: true });
const F = `${OUT}/facts.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
type Opt = { w?: number; h?: number; night?: boolean; reduce?: boolean };
type Phone = { perm?: "default" | "denied" | "granted"; answer?: "granted" | "denied" | "never"; push?: "ok" | "fail" | "none" };
const ctx = (b: Browser, o: Opt = {}) => b.newContext({ viewport: { width: o.w ?? 412, height: o.h ?? 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true, reducedMotion: o.reduce ? "reduce" : "no-preference" });

async function phone(context: BrowserContext, p: Phone = {}) {
  await context.addInitScript((q) => {
    const w = window as unknown as { __asked: number; __t: Record<string, number>; Notification: unknown; PushManager: unknown };
    w.__asked = 0; w.__t = {};
    if (typeof Notification === "undefined") w.Notification = function () {};
    let perm = q.perm ?? "default";
    Object.defineProperty(Notification, "permission", { get: () => perm, configurable: true });
    (Notification as unknown as { requestPermission: () => Promise<string> }).requestPermission = () => { w.__asked++; if (q.answer === "never") return new Promise(() => undefined); perm = q.answer ?? "denied"; return Promise.resolve(perm); };
    if (q.push && q.push !== "none") {
      const sub = { endpoint: "https://push.example/abc", unsubscribe: async () => true, toJSON: () => ({ endpoint: "https://push.example/abc", keys: { p256dh: "k", auth: "a" } }) };
      const fake = { pushManager: { getSubscription: async () => null, subscribe: async () => { if (q.push === "fail") throw new Error("push service down"); return sub; } } };
      if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker, "ready", { get: () => Promise.resolve(fake), configurable: true });
      w.PushManager = function () {};
    }
    // when the step, the sample and the two buttons first show, in ms from the step
    const seen = (k: string) => { if (!(k in w.__t)) w.__t[k] = performance.now(); };
    new MutationObserver(() => {
      if (document.querySelector('[aria-label="Order alerts"]')) seen("step");
      if (document.querySelector(".ui-slip-body .ui-btn.ui-arrive")) seen("buttons");
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  }, p);
}
async function open(context: BrowserContext, page: Page, o: Opt = {}, p: Phone = {}) {
  if (o.night) await context.addInitScript(() => { try { localStorage.setItem("gs-theme", "night"); } catch { /* */ } });
  await setup(context, page, [], { pin: null }); await phone(context, p);
  await page.goto("/customer/");
  await page.getByRole("heading", { name: "Get order alerts" }).waitFor();
}
const landed = async (page: Page) => { await page.getByRole("button", { name: "Turn on alerts" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(450); };

const measure = (page: Page) => page.evaluate(() => {
  const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const rgb = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (e: Element | null): number[] => { for (let n: Element | null = e; n; n = n.parentElement) { const b = rgb(getComputedStyle(n).backgroundColor); if (b && b.a > 0.99) return b.c; } return [255, 255, 255]; };
  const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100; };
  const hex = (c: number[]) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const box = (e: Element | null) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const text = (e: Element | null) => { if (!e) return null; const cs = getComputedStyle(e); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2; return { words: (e.textContent || "").trim(), box: box(e), size: cs.fontSize, weight: cs.fontWeight, color: hex(rgb(cs.color)!.c), on: hex(bgOf(e)), contrast: ratio(rgb(cs.color)!.c, bgOf(e)), lines: Math.round(e.getBoundingClientRect().height / lh), shown: cs.display !== "none" && cs.visibility !== "hidden" }; };
  const q = (s: string) => document.querySelector(s);
  const root = q("section.ui-landing") as HTMLElement; const slip = q(".ui-slip") as HTMLElement;
  const bell = q(".ui-bellbadge") as HTMLElement; const sample = q(".ui-alert-sample") as HTMLElement; const later = q(".ui-slip-later") as HTMLElement;
  const btns = [...document.querySelectorAll<HTMLButtonElement>(".ui-slip-body > button")];
  const b = (e: Element | null) => e?.getBoundingClientRect();
  const bcs = getComputedStyle(bell), scs = getComputedStyle(sample);
  const sampleShown = scs.display !== "none";
  return {
    viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme, scroll: { client: root.clientHeight, content: root.scrollHeight }, page: hex(bgOf(root)),
    logo: box(q(".ui-landing-head h1")), kicker: text(q(".ui-landing-head .ui-kicker")), slip: box(slip), slipFill: hex(bgOf(slip)),
    title: text(q(".ui-slip-title")), why: text(q(".ui-slip-why")),
    bell: { box: box(bell), disc: hex(rgb(bcs.backgroundColor)!.c), icon: hex(rgb(bcs.color)!.c), iconOnDisc: ratio(rgb(bcs.color)!.c, rgb(bcs.backgroundColor)!.c), discOnSlip: ratio(rgb(bcs.backgroundColor)!.c, bgOf(slip)) },
    sample: sampleShown ? { box: box(sample), top: text(sample.querySelector(".mono")), line: text(sample.querySelector("span:last-child > span:last-child")), opacity: scs.opacity, edgeOnSlip: ratio(rgb(scs.borderTopColor)!.c, bgOf(slip)), fill: hex(rgb(scs.backgroundColor)!.c) } : null,
    later: text(later),
    gaps: { whyToBell: Math.round((b(bell)!.top - b(q(".ui-slip-why"))!.bottom) * 10) / 10, bellToSample: sampleShown ? Math.round((b(sample)!.top - b(bell)!.bottom) * 10) / 10 : null,
      sampleToLater: sampleShown ? Math.round((b(later)!.top - b(sample)!.bottom) * 10) / 10 : null, bellToLater: Math.round((b(later)!.top - b(bell)!.bottom) * 10) / 10,
      laterToButton: btns[0] ? Math.round((b(btns[0])!.top - b(later)!.bottom) * 10) / 10 : null, slipToBottom: Math.round((innerHeight - b(slip)!.bottom) * 10) / 10 },
    buttons: btns.map((x) => { const cs = getComputedStyle(x); const bg = rgb(cs.backgroundColor)!; const fill = bg.a > 0.99 ? bg.c : bgOf(x.parentElement); return { words: (x.textContent || "").trim(), box: box(x), disabled: x.disabled, shown: cs.visibility !== "hidden", opacity: cs.opacity, fill: hex(fill), color: hex(rgb(cs.color)!.c), contrast: ratio(rgb(cs.color)!.c, fill), edge: cs.borderTopWidth + " " + hex(rgb(cs.borderTopColor)!.c), edgeContrast: ratio(rgb(cs.borderTopColor)!.c, bgOf(x.parentElement)), size: cs.fontSize, busy: x.getAttribute("aria-busy"), cls: x.className }; }),
    focused: document.activeElement?.tagName + (document.activeElement?.className ? "." + document.activeElement.className : ""),
    group: q('[role="group"]')?.getAttribute("aria-label"), headings: [...document.querySelectorAll("h1,h2,h3")].map((h) => h.tagName + ": " + ((h.textContent || "").trim() || h.querySelector("[aria-label]")?.getAttribute("aria-label") || h.querySelector("img")?.getAttribute("alt") || "(picture)")),
    hiddenFromReader: [bell.getAttribute("aria-hidden"), sample.getAttribute("aria-hidden")], live: [...document.querySelectorAll('[role="status"],[role="alert"],[aria-live]')].map((e) => (e.getAttribute("role") || e.getAttribute("aria-live")) + ": " + (e.textContent || "").trim()).filter((s) => !/: $/.test(s)),
    times: (window as unknown as { __t: Record<string, number> }).__t, asked: (window as unknown as { __asked: number }).__asked,
  };
});
const shot = async (page: Page, name: string) => { await page.screenshot({ path: `${OUT}/${name}.png` }); };
const nextScreen = (page: Page) => page.evaluate(() => ({ title: (document.querySelector(".ui-slip-title, h2, h1")?.textContent || "").trim(), alertsWords: /alerts/i.test(document.body.innerText), body: document.body.innerText.replace(/\s+/g, " ").slice(0, 400), asked: (window as unknown as { __asked: number }).__asked, mark: localStorage.getItem("gs_alerts_asked"), off: localStorage.getItem("gs-alerts-off") }));

test("first open: three frames of the motion, then the settled screen", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page);
  // the same motion, held at fixed times: the page's own animation is paused and set by hand, so each frame is exact
  const at = async (ms: number) => page.evaluate((t) => { for (const a of document.querySelector(".ui-alert-sample")!.getAnimations()) { a.pause(); a.currentTime = t; } }, ms);
  await at(300); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(120); await shot(page, "007-frame-0300"); facts.frame300 = await measure(page);
  await at(780); await page.waitForTimeout(120); await shot(page, "007-frame-0780"); facts.frame780 = await measure(page);
  await page.evaluate(() => { for (const a of document.querySelector(".ui-alert-sample")!.getAnimations()) a.finish(); });
  await landed(page); await shot(page, "007-settled"); facts.day = await measure(page);
  save(); await context.close();
});

test("timing on a free run: when the two buttons show", async ({ browser }) => {
  const runs: number[] = [];
  for (let i = 0; i < 3; i++) { const context = await ctx(browser); const page = await context.newPage(); await open(context, page); await landed(page);
    const t = await page.evaluate(() => (window as unknown as { __t: Record<string, number> }).__t); runs.push(Math.round(t.buttons - t.step)); await context.close(); }
  facts.buttonsAfterMs = runs; save();
});

test("busy: the phone's question never answered, then 8 s", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, { answer: "never" }); await landed(page);
  const t0 = Date.now(); await page.getByRole("button", { name: "Turn on alerts" }).click(); await page.waitForTimeout(500);
  facts.busy = await measure(page); await shot(page, "007-busy");
  await page.getByRole("button", { name: "Use my current location" }).waitFor({ timeout: 12000 }); facts.busyMovedOnAfterMs = Date.now() - t0;
  facts.afterNever = await nextScreen(page); await shot(page, "007-next"); save(); await context.close();
});

for (const [name, p] of [["allow-ok", { answer: "granted", push: "ok" }], ["allow-fail", { answer: "granted", push: "fail" }], ["block", { answer: "denied", push: "ok" }]] as const)
  test(`answer ${name}`, async ({ browser }) => {
    const context = await ctx(browser); const page = await context.newPage(); await open(context, page, {}, p as Phone); await landed(page);
    const t0 = Date.now(); await page.getByRole("button", { name: "Turn on alerts" }).click();
    await page.getByRole("button", { name: "Use my current location" }).waitFor({ timeout: 12000 }); const ms = Date.now() - t0; await page.waitForTimeout(300);
    facts[`answer-${name}`] = { ms, ...(await nextScreen(page)) }; await shot(page, `007-after-${name}`);
    await page.reload(); await page.getByRole("button", { name: "Use my current location" }).waitFor(); facts[`answer-${name}-reload`] = { askAgain: await page.getByRole("heading", { name: "Get order alerts" }).count() };
    save(); await context.close();
  });

test("I'll check the app myself, and a reload before any answer", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page); await landed(page);
  await page.reload(); await page.getByRole("heading", { name: "Get order alerts" }).waitFor(); await landed(page); const again = await page.getByRole("heading", { name: "Get order alerts" }).count();
  await page.getByRole("button", { name: "I'll check the app myself" }).click(); await page.getByRole("button", { name: "Use my current location" }).waitFor(); await page.waitForTimeout(300);
  facts.notNow = { shownAgainAfterReload: again, ...(await nextScreen(page)) };
  await page.goBack().catch(() => undefined); await page.waitForTimeout(600); facts.backFromNext = { url: page.url(), ask: await page.getByRole("heading", { name: "Get order alerts" }).count(), text: (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 120) };
  save(); await context.close();
});

test("alerts blocked in the phone, and already allowed: is the step shown", async ({ browser }) => {
  const r: Record<string, unknown> = {};
  for (const perm of ["denied", "granted"] as const) { const context = await ctx(browser); const page = await context.newPage();
    await setup(context, page, [], { pin: null }); await phone(context, { perm }); await page.goto("/customer/");
    await page.getByRole("button", { name: "Use my current location" }).waitFor(); r[perm] = { ask: await page.getByRole("heading", { name: "Get order alerts" }).count() }; await context.close(); }
  facts.notShown = r; save();
});

for (const [name, o] of [["night", { night: true }], ["390x844", { w: 390, h: 844 }], ["360x780", { w: 360, h: 780 }], ["360x640", { w: 360, h: 640 }], ["320x568", { w: 320, h: 568 }], ["side-844x390", { w: 844, h: 390 }], ["reduce", { reduce: true }]] as const)
  test(`look ${name}`, async ({ browser }) => {
    const context = await ctx(browser, o as Opt); const page = await context.newPage(); await open(context, page, o as Opt); await landed(page);
    facts[name] = await measure(page); await shot(page, `007-${name}`);
    if (name === "side-844x390") { await page.locator("section.ui-landing").evaluate((e) => e.scrollTo(0, e.scrollHeight)); await page.waitForTimeout(200); await shot(page, "007-side-end"); }
    if (name === "night") { await page.getByRole("button", { name: "Turn on alerts" }).focus(); }
    save(); await context.close();
  });

test("keys and the screen reader's order", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await open(context, page); await landed(page);
  const order: string[] = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => (document.activeElement?.textContent || document.activeElement?.tagName || "").trim().slice(0, 40))); }
  const tree = await page.locator("section.ui-landing").ariaSnapshot();
  facts.keys = { tabOrder: order, tree }; save(); await context.close();
});
