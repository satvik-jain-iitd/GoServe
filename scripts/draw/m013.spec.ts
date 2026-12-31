// SCREEN-013 menu, 22 Dec (owner: the food pictures look small, the Add buttons take too much space). Drawn on the live build (4cf87c4, :4180).
// The 12 menu pictures are his own (PQ-4, appetite/menu-photos); dish names from that list; prices are test prices of the picture, not real ones.
// "today" is the build as it is. "proposed" changes only CSS, injected for the picture: a bigger photo on each row, and Add as a round + on the photo.
import { test, type Page, type BrowserContext } from "@playwright/test";
import fs from "node:fs";
import { setup } from "/home/claude/goserve/app/tests/e2e/helpers";
import { NINE } from "/home/claude/goserve/app/tests/e2e/screensSteps";
const OUT = "/home/claude/work/review/m013"; const IMG = OUT + "/img/";
const facts: Record<string, unknown> = {};
const NAMES = ["Veg thali", "Rajma chawal", "Chhole chawal", "Kadhi chawal", "Khichdi", "Aloo paratha", "Methi paratha", "Besan cheela", "Uttapam", "Litti chokha", "Poha", "Luchi aloo"];
const PRICE = [125, 110, 110, 100, 90, 80, 80, 70, 90, 90, 60, 80];
const MENU = NAMES.map((name, i) => ({ id: `d${i}`, name, price_paise: PRICE[i] * 100, image_url: `https://img.test/${String(i).padStart(2, "0")}.webp`, image_credit: null, veg: true, category: i === 0 ? "Thali" : i < 5 ? "Mains" : i < 9 ? "Breakfast" : "Bihar specials", available: true, description: null, kitchen_id: "k1" }));
const CSS = `
 .ui-tile { grid-template-columns: 132px minmax(0,1fr) !important; align-items: stretch !important; gap: 14px !important; padding: 10px !important; position: relative }
 .ui-tile .ui-photo, .ui-tile > img, .ui-tile .ui-ph { width: 132px !important; height: 132px !important; border-radius: 12px !important; }
 .ui-tile h3 { font-size: 18px !important; line-height: 1.25 !important }
 .rv-add { position: absolute !important; left: 104px; top: 104px; width: 44px !important; min-width: 44px !important; height: 44px !important; min-height: 44px !important; padding: 0 !important; border-radius: 22px !important; font-size: 0 !important;
   box-shadow: 0 2px 8px rgba(30,40,20,.3), 0 0 0 3px var(--md-surface) !important; display: grid !important; place-items: center }
 .rv-add > * { display: none !important }
 .rv-add { background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 5v14M5 12h14' stroke='white' stroke-width='2.6' stroke-linecap='round'/%3E%3C/svg%3E") !important; background-size: 24px !important; background-repeat: no-repeat !important; background-position: center !important; color: transparent !important }
 .rv-step { position: absolute !important; left: 66px; top: 106px; height: 40px !important; min-height: 40px !important; border-radius: 20px !important; background: var(--md-primary) !important; color: var(--md-on-primary) !important;
   box-shadow: 0 2px 8px rgba(30,40,20,.3), 0 0 0 3px var(--md-surface) !important; padding: 0 4px !important; gap: 2px !important }
 .rv-step button { width: 34px !important; min-width: 34px !important; height: 34px !important; min-height: 34px !important; color: inherit !important; background: transparent !important; border: 0 !important }
 .rv-step output, .rv-step span { min-width: 18px; text-align: center; font-weight: 700; color: inherit !important }`;
async function open(page: Page, c: BrowserContext, w: number, h: number) {
  await page.clock.install({ time: NINE }); await page.setViewportSize({ width: w, height: h });
  await c.route("https://img.test/**", (r) => r.fulfill({ path: IMG + r.request().url().split("/").pop(), contentType: "image/webp" }));
  const net = await setup(c, page); net.state.menu = MENU.map((d) => ({ ...d }));
  await page.goto("/customer/"); await page.getByRole("button", { name: "Add Rajma chawal" }).waitFor();
  await page.waitForFunction(() => [...document.images].filter((i) => i.src.includes("img.test")).every((i) => i.complete)); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
}
const propose = (page: Page) => page.evaluate((css) => {
  const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
  const mark = () => { for (const b of document.querySelectorAll<HTMLElement>(".ui-tile button")) if (/^Add /.test(b.getAttribute("aria-label") || "")) b.classList.add("rv-add");
    for (const b of document.querySelectorAll<HTMLElement>(".ui-tile button")) if (/^Less /.test(b.getAttribute("aria-label") || "")) b.parentElement!.classList.add("rv-step"); };
  mark(); new MutationObserver(mark).observe(document.body, { subtree: true, childList: true });
}, CSS);
const measure = (page: Page) => page.evaluate(() => { const t = document.querySelector(".ui-tile")!; const ph = t.querySelector("img, .ui-photo, .ui-ph")!.getBoundingClientRect(); const add = [...t.querySelectorAll("button")].pop()!.getBoundingClientRect();
  const tabs = document.querySelector(".ui-tabs")?.getBoundingClientRect().top ?? innerHeight; const rows = [...document.querySelectorAll(".ui-tile")].filter((x) => x.getBoundingClientRect().bottom < tabs).length;
  return { photo: [Math.round(ph.width), Math.round(ph.height)], add: [Math.round(add.width), Math.round(add.height)], tile: Math.round(t.getBoundingClientRect().height), rowsWhole: rows }; });
for (const [w, h] of [[412, 915], [360, 640]]) for (const mode of ["today", "proposed"]) test(`menu ${mode} ${w}`, async ({ browser }) => {
  const c = await browser.newContext({ deviceScaleFactor: 2, serviceWorkers: "block", baseURL: "http://localhost:4180", isMobile: true, hasTouch: true }); const page = await c.newPage();
  await open(page, c, w, h); if (mode === "proposed") { await propose(page); await page.waitForTimeout(200); }
  await page.locator(".ui-scroll").evaluate((el) => { const t = [...el.querySelectorAll(".ui-tile")][1] as HTMLElement; el.scrollTo(0, t.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 56); }); await page.waitForTimeout(300);
  facts[`${mode}${w}`] = await measure(page); await page.screenshot({ path: `${OUT}/${mode}${w}.png` });
  if (w === 412) { await page.getByRole("button", { name: "Add Rajma chawal" }).click(); await page.getByRole("button", { name: "More Rajma chawal" }).click(); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/${mode}${w}-two.png` });
    await page.getByRole("button", { name: "Less Rajma chawal" }).click(); await page.getByRole("button", { name: "Less Rajma chawal" }).click(); await page.waitForTimeout(400);
    facts[`${mode}${w}-back`] = { add: await page.getByRole("button", { name: "Add Rajma chawal" }).count(), stepper: await page.getByRole("button", { name: "Less Rajma chawal" }).count() }; await page.screenshot({ path: `${OUT}/${mode}${w}-back.png` }); }
  const f = `${OUT}/facts.json`; const all = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}; fs.writeFileSync(f, JSON.stringify({ ...all, ...facts }, null, 1)); await c.close();
});
