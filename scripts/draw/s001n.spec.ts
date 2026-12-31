// CR-0050, the name intro (owner locked it, 22 Dec): frames for its storyboard, drawn on the live build (main 1cbb9fa, :4180).
// The welcome as it ends today, with its real name in the header. For each frame the name is moved and scaled from the centre (where the start screen
// puts it, 62 % of the width, at most 300 px) to its own place in the header, and the rest of the welcome is faded. Simulated for the picture only.
import { test, type Browser, type Page } from "@playwright/test";
import fs from "node:fs";
import { signinSetup } from "/home/claude/goserve/app/tests/e2e/signin-steps";
const OUT = "/home/claude/work/review/s001n"; fs.mkdirSync(OUT, { recursive: true });
const facts: Record<string, unknown> = {};
const ctx = (b: Browser, size: { width: number; height: number }) => b.newContext({ viewport: size, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true });
// the frame at t seconds: name opacity, glide progress (0 at the centre, 1 in the header), the rest of the welcome's opacity
const FRAMES: [number, number, number, number][] = [[0, 0, 0, 0], [0.3, 0.5, 0, 0], [0.6, 1, 0, 0], [1.05, 1, 0.82, 0], [1.3, 1, 1, 0], [1.45, 1, 1, 0.5], [1.6, 1, 1, 1]];
const frame = (page: Page, [, o, g, r]: [number, number, number, number]) => page.evaluate(([o, g, r]) => {
  const lock = document.querySelector("main.ui-welcome .ui-lockup") as HTMLElement;
  lock.style.transform = ""; const b = lock.getBoundingClientRect();
  const cw = Math.min(innerWidth * 0.62, 300), s0 = cw / b.width;
  const dx = innerWidth / 2 - (b.left + b.width / 2), dy = innerHeight / 2 - (b.top + b.height / 2);
  const s = s0 + (1 - s0) * g;
  lock.style.transformOrigin = "center"; lock.style.transform = `translate(${dx * (1 - g)}px, ${dy * (1 - g)}px) scale(${s})`; lock.style.opacity = String(o);
  const chain = new Set<Element>(); for (let e: Element | null = lock; e && e !== document.body; e = e.parentElement) chain.add(e);
  for (const e of chain) for (const k of [...(e.parentElement?.children ?? [])]) if (!chain.has(k) && k !== lock) (k as HTMLElement).style.opacity = String(r);
  return { header: [Math.round(b.width), Math.round(b.left), Math.round(b.top)], centreWidth: Math.round(cw), scaleFrom: Math.round(s0 * 100) / 100 };
}, [o, g, r]);
for (const size of [{ width: 412, height: 915 }, { width: 360, height: 640 }]) test(`name intro ${size.width}`, async ({ browser }) => {
  const c = await ctx(browser, size); await c.addInitScript(() => { try { localStorage.setItem("gs_intro_seen", "1"); } catch { /* */ } });
  const page = await c.newPage(); await signinSetup(c, page, { size });
  await page.goto("/customer/"); await page.getByRole("button", { name: "Continue with Google" }).waitFor(); await page.locator(".ui-start").waitFor({ state: "detached", timeout: 10000 }); await page.waitForTimeout(500);
  for (const f of FRAMES) { facts[`${size.width}`] = await frame(page, f); await page.waitForTimeout(80); await page.screenshot({ path: `${OUT}/n${size.width}-t${String(Math.round(f[0] * 100)).padStart(3, "0")}.png` }); }
  fs.writeFileSync(`${OUT}/facts.json`, JSON.stringify(facts, null, 1)); await c.close();
});
