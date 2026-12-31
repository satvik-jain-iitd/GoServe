// SCREEN-001 Loading: real frames with their times (screencast), the wait that does not end, and the server that fails.
import { test, type Page, type BrowserContext } from "@playwright/test";
import { setup } from "/home/claude/work/app-asis/tests/e2e/helpers";
import fs from "node:fs";
const OUT = "/home/claude/work/review/s001"; const F = `${OUT}/facts2.json`; const facts: Record<string, unknown> = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, "utf8")) : {};
const save = () => fs.writeFileSync(F, JSON.stringify(facts, null, 1));
const ctx = (browser: import("@playwright/test").Browser) => browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4181" });
const marks = (page: Page) => page.addInitScript(() => { const m: Record<string, number | string> = {}; (window as never as { __m: object }).__m = m; const seen: string[] = [];
  const tick = () => { const now = Math.round(performance.now()); const w = document.querySelector<HTMLElement>(".ui-wait"); const kind = w ? `wait:${w.dataset.of ?? "app"}` : document.querySelector("#root")?.childElementCount ? `screen:${(document.querySelector("h1, h2")?.textContent || document.querySelector("[class^=ui-]")?.className || "?").slice(0, 40)}` : "blank";
    if (seen[seen.length - 1] !== kind) { seen.push(kind); m[`${seen.length}. ${kind}`] = now; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
async function cast(context: BrowserContext, page: Page, name: string, ms: number) {
  const cdp = await context.newCDPSession(page); const frames: { ts: number; data: string }[] = [];
  cdp.on("Page.screencastFrame", (f) => { frames.push({ ts: f.metadata.timestamp! * 1000, data: f.data }); void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
  await page.goto("/customer/"); await page.waitForTimeout(ms); await cdp.send("Page.stopScreencast");
  const origin = await page.evaluate(() => performance.timeOrigin); const m = await page.evaluate(() => (window as never as { __m: object }).__m);
  fs.mkdirSync(`${OUT}/cast-${name}`, { recursive: true }); const list: number[] = [];
  frames.forEach((f) => { const t = Math.round(f.ts - origin); list.push(t); fs.writeFileSync(`${OUT}/cast-${name}/f${String(t).padStart(5, "0")}.png`, Buffer.from(f.data, "base64")); });
  facts[`cast-${name}`] = { marks: m, frames: list }; save();
}
test("cast signed out", async ({ browser }) => { const context = await ctx(browser); const page = await context.newPage(); const net = await setup(context, page, [], {}); net.state.anonymous = true as never; await marks(page); await cast(context, page, "out", 3000); await context.close(); });
test("cast signed in, saved place", async ({ browser }) => { const context = await ctx(browser); const page = await context.newPage(); await setup(context, page, [], { pin: "110016" }); await marks(page); await cast(context, page, "in", 3000); await context.close(); });
test("sign-in read never answers", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await setup(context, page, [], { pin: "110016" });
  await page.route("**/auth/v1/user*", async () => { await new Promise(() => {}); });
  await page.goto("/customer/"); const at: Record<string, unknown> = {};
  for (const s of [5, 10, 30]) { await page.waitForTimeout((s - (Object.keys(at).length ? [5, 10][Object.keys(at).length - 1] : 0)) * 1000);
    at[`${s}s`] = await page.evaluate(() => ({ wait: !!document.querySelector(".ui-wait"), words: (document.body.innerText || "").trim().slice(0, 80), buttons: document.querySelectorAll("button, a[href]").length })); }
  await page.screenshot({ path: `${OUT}/hang-30s.png` }); facts.hang = at; save(); await context.close();
});
test("sign-in read fails", async ({ browser }) => {
  const context = await ctx(browser); const page = await context.newPage(); await setup(context, page, [], { pin: "110016" });
  await page.route("**/auth/v1/**", (r) => r.abort("internetdisconnected")); await marks(page);
  await page.goto("/customer/"); await page.waitForTimeout(6000);
  facts.down = { marks: await page.evaluate(() => (window as never as { __m: object }).__m), words: await page.evaluate(() => (document.body.innerText || "").trim().slice(0, 200)) };
  await page.screenshot({ path: `${OUT}/down.png` }); save(); await context.close();
});
