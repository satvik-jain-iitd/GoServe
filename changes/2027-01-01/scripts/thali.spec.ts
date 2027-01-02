// Stage 3 of the locked design: the menu, the filter, the dish, About your food (CUSTOMER-013 to 015).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { order } from "/home/claude/gs-fix/app/tests/e2e/helpers";
import { NINE } from "/home/claude/gs-fix/app/tests/e2e/screensSteps";
import { ownLines } from "/home/claude/gs-fix/app/tests/e2e/locked/only";
import { locked } from "/home/claude/gs-fix/app/tests/e2e/locked/locked";
import { menu12, MENU12 } from "/home/claude/gs-fix/app/tests/e2e/locked/menu12";
import { phoneOf } from "/home/claude/gs-fix/app/tests/e2e/locked/moment";

const PICS = [/icon extra: \d+,\d+ 20×(20|6)/, /icon extra: 28,\d+ 12×12/, /photo (extra|moved|missing)/, /box (missing|extra): \d+,(35|32)\d /, /box extra: 0,\d+ \d+×(116|117|63|64) ground (69,101,78|28,39,64)/];   // the banner's photos and how far its running bar is; looked at by eye
type Net = Awaited<ReturnType<typeof menu12>>;
async function open(context: BrowserContext, page: Page, name: string, change?: (net: Net) => void, orders: object[] = []) {
  await page.clock.install({ time: NINE });
  const net = await menu12(context, page, {}, orders); change?.(net);
  await phoneOf(context, page, name);
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0);
  return net;
}
const here = async (page: Page) => { await expect(page.getByRole("button", { name: "Rajma chawal details" })).toBeVisible(); await page.waitForTimeout(700); };
for (const name of ["v3-m-top-d", "v3-m-top-n", "v3-m-360"]) test(`${name}: the menu`, async ({ context, page }) => { await open(context, page, name); await here(page); await locked(page, name, { known: PICS }); });
for (const name of ["v3-m-two-d", "v3-m-two-n"]) test(`${name}: two added, scrolled`, async ({ context, page }) => {
  await open(context, page, name); await here(page); if (name.endsWith("-d")) await page.getByRole("switch", { name: "Veg only, whole menu" }).check(); await page.getByRole("button", { name: "Add Rajma chawal" }).click(); await page.getByRole("button", { name: "More Rajma chawal" }).click();
  await page.locator(".ui-scroll").evaluate((e) => { e.scrollTop = 430; }); await page.waitForTimeout(500); await locked(page, name, { known: [...PICS, /0,752 412×98/, /354,737 38×/, /icon missing: 28,143/] });
});
for (const [name, words] of [["zp-013d-d", "chawal"], ["zp-013e-d", "pizza"]]) test(`${name}: search for ${words}`, async ({ context, page }) => { await open(context, page, name); await here(page); await page.getByRole("searchbox", { name: "Search dishes" }).fill(words); await page.waitForTimeout(400); await locked(page, name, { blur: true, known: PICS }); });
for (const name of ["zp-013g-d", "zp-013g-n"]) test(`${name}: the kitchen is closed`, async ({ context, page }) => { await open(context, page, name, (n) => { n.state.kitchens = (n.state.kitchens as object[]).map((k) => ({ ...k, open: false })); }); await here(page); await locked(page, name, { known: [...PICS, /“(Delivery|History|Kadhi chawal details)”/, /0,850 412×65/, /icon extra: \d+,857 24×24/, /box extra: 252,/], below: 700 });
  expect(Math.abs((await page.getByRole("heading", { name: "Mains" }).boundingBox())!.y - 286)).toBeLessThanOrEqual(4);   // read from the picture: this drawing's measurements hold only its lower part
});
test("zp-013h-d: the menu is on its way", async ({ context, page }) => { await open(context, page, "zp-013h-d", (n) => { n.state.menu = []; }); await expect(page.getByText("The menu is on its way")).toBeVisible(); await page.waitForTimeout(400); await locked(page, "zp-013h-d", { known: [...PICS, /“(Delivery|History)”/, /0,850 412×65/, /icon extra: \d+,857 24×24/], below: 760 }); });
for (const name of ["zp-014-d", "zp-014-n", "zp-014-s"]) test(`${name}: the filter`, async ({ context, page }) => { await open(context, page, name); await here(page); await page.getByRole("button", { name: "Filter the menu" }).click(); await page.getByLabel("Mains").check(); await page.waitForTimeout(400); await locked(page, name, { below: name.endsWith("s") ? 225 : 498, known: [...PICS, /box extra: 20,\d+ 22×22/] }); });
for (const name of ["zp-015-d", "zp-015-n", "zp-015-s"]) test(`${name}: a dish`, async ({ context, page }) => { await open(context, page, name); await here(page); await page.getByRole("button", { name: "Rajma chawal details" }).click(); await page.waitForTimeout(500); await locked(page, name, { below: name.endsWith("s") ? 390 : 690, known: [...PICS, /button extra: “(Less|More) /] }); });
test("ph-c-food-d: about your food", async ({ context, page }) => { await open(context, page, "ph-c-food-d"); await here(page); await page.getByRole("button", { name: "About your food" }).click(); await page.waitForTimeout(300); await locked(page, "ph-c-food-d", { known: [/7:40/, /icon/, /12×12|27×13|16×16|112×4/, /24×24 (ground 255,255,255|2 )/, /typeface: “FSSAI/, /86,100,90/, /button extra: “Back”/, /box extra: 0,0 412×130/] }); });
for (const name of ["zp-013k-d", "zp-013k-n"]) test(`${name}: slow, the menu seen last`, async ({ context, page }) => {
  const net = await open(context, page, name); await here(page); net.state.menuUp = false; await page.reload(); await expect(page.getByText("GoServe is slow right now. Showing the menu you saw last.")).toBeVisible({ timeout: 15_000 }); await here(page); await locked(page, name, { known: [...PICS, /0,(132|225) 412×/] });
});
for (const name of ["mm-013i-d", "mm-013i-n"]) test(`${name}: an order is on the way`, async ({ context, page }) => {
  const at = new Date(NINE.getTime() - 20 * 60_000).toISOString();
  await open(context, page, name, (n) => { n.state.tracking = { updated_at: NINE.toISOString(), eta_lo_min: 8, eta_late: false, eta_floor_min: null } as never; }, [order("out_for_delivery", at, at)]);
  const back = page.getByRole("button", { name: "Back to menu" }); await page.waitForTimeout(1500); if (await back.count()) await back.first().click();
  await here(page); await expect(page.getByRole("button", { name: "On the way. 8 min. Open the order" })).toBeVisible(); await page.waitForTimeout(400); await locked(page, name, { known: [...PICS, /icon (extra|moved)/] });
});
test("ph-c-foot-d: the end of the menu", async ({ context, page }) => {
  await open(context, page, "ph-c-foot-d"); await here(page); await page.locator(".ui-scroll").evaluate((e) => { e.scrollTop = e.scrollHeight; }); await page.waitForTimeout(500);
  await expect(page.getByText("Cooked at Hauz Khas Kitchen · FSSAI 10000000000000")).toBeInViewport(); await page.screenshot({ path: "/tmp/lk/ph-c-foot-d.png" });
});
test("mm-013j-d: grey shapes while the menu loads", async ({ context, page }) => {
  let go = () => undefined as void; const held = new Promise<void>((r) => { go = r; });
  await page.clock.install({ time: NINE }); await menu12(context, page); await phoneOf(context, page, "mm-013j-d");
  await context.route(/\/rest\/v1\/menu_items/, async (r) => { await held; await r.fallback(); });
  await page.goto("/customer/"); await expect(page.locator(".ui-shapes")).toBeVisible({ timeout: 10_000 }); await expect(page.locator(".ui-open")).toHaveCount(0); await page.waitForTimeout(500); await page.screenshot({ path: "/tmp/lk/mm-013j-d.png" });
  await expect(page.getByRole("searchbox", { name: "Search dishes" })).toBeEnabled(); go(); await here(page); await expect(page.locator(".ui-shapes")).toHaveCount(0);
});
for (const name of ["nt-032-dish-d", "nt-032-dish-n", "nt-032-told-d", "nt-032-told-n"]) test(`${name}: a sold-out dish can be waited for`, async ({ context, page }) => {
  const told = name.includes("told");
  await open(context, page, name, (n) => { n.state.menu = MENU12.map((d) => (d.id === "d1" ? { ...d, available: false } : { ...d })); n.state.answers.notice_choices_v1 = { how: true, dishes: told ? ["d1"] : [], open: [] }; }); await here(page);
  await expect(page.getByText(told ? "We will tell you." : "Tell me when it is back")).toBeVisible();
  await page.locator(".ui-tile.sold").evaluate((t) => { document.querySelector(".ui-scroll")!.scrollTop += t.getBoundingClientRect().top - 330; }); await page.waitForTimeout(500);
  const price = await ownLines(page, page.locator(".ui-tile", { hasText: "Kadhi chawal" }).locator("p.ui-price"), { text: "₹100", night: name.endsWith("-n"), font: [17, "600", "DM Mono"], words: [[27, 794, 38, 21], [29, 796, 42, 23]] });
  await locked(page, name, { known: [...price.known, ...PICS, /See below|0,814 412×36|icon missing: 161,824|354,838 38×|363,847 20×3|corner: 0,0 412×152|box (missing|extra): (20,1(32|52) 372|32,165 \d+)×|button extra: “(Tell me when|Remove: |Add Kadhi)/] }); await price.still();   // it is scrolled here: See below stands only before the first scroll (CR-0024); the two answers are buttons
});

// ---- the thali is a dish in the list ----
import { writeFileSync } from "node:fs";
const TH = "/home/claude/work/still/thali";
test("th-today-d", async ({ context, page }) => { await open(context, page, "v3-m-top-d"); await here(page); await page.screenshot({ path: `${TH}/today-d.png` });
  const dump = await page.evaluate(() => { const out: string[] = []; const walk = (e: Element, d: number) => { const r = e.getBoundingClientRect(); if (r.width === 0 || d > 16 || r.y > 1500) return; const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).filter(Boolean).join(" ");
    if (!/^(svg|path|g|circle|line|rect|polygon|polyline)$/.test(e.tagName.toLowerCase())) out.push(`${" ".repeat(d)}${e.tagName.toLowerCase()}.${(e.getAttribute("class") || "").replace(/\s+/g, ".")} [${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}] ${own.slice(0, 50)}`); for (const c of e.children) walk(c, d + 1); }; walk(document.querySelector("#root")!, 0); return out.join("\n"); });
  writeFileSync(`${TH}/dom.txt`, dump); });
type Th = { where: "first" | "after"; scroll?: boolean; from?: number[]; bar?: string };
async function thali(page: Page, t: Th) {
  return page.evaluate(async (t) => {
    document.querySelector(".ui-thali-row")!.remove();
    const blocks = [...document.querySelectorAll(".ui-scroll > div")].filter((d) => d.querySelector(":scope > .ui-section")) as HTMLElement[], mains = blocks[0], c = mains.cloneNode(true) as HTMLElement;
    c.querySelector("h2")!.textContent = "Thali"; const tiles = [...c.querySelectorAll<HTMLElement>(".ui-tile")]; const fr = t.from ?? [0, 1]; tiles.forEach((x, i) => { if (!fr.includes(i)) x.remove(); }); tiles.splice(0, tiles.length, ...fr.map((i) => tiles[i])); const ls = c.querySelector(".ui-list")!; tiles.forEach((x) => ls.append(x)); tiles.forEach((x) => { const im = x.querySelector("img")!; im.loading = "eager"; });
    const set = (a: HTMLElement, name: string, meta: string, price: string, pic: string) => { a.querySelector(".ui-most")?.remove(); { const h = a.querySelector("h3")!; const tn = [...h.childNodes].filter((n) => n.nodeType === 3).pop(); if (tn) tn.textContent = name; else h.append(name); if (/^Non/.test(name)) h.querySelectorAll(":scope > *").forEach((m) => m.remove()); } a.querySelector(".ui-meta")!.textContent = meta; a.querySelector(".ui-price")!.textContent = price; const im = a.querySelector<HTMLImageElement>("img")!; im.src = im.src.replace(/\d\d(\.webp)/, pic + "$1"); im.removeAttribute("srcset"); a.querySelectorAll("button").forEach((b) => { const l = b.getAttribute("aria-label"); if (l) b.setAttribute("aria-label", l.replace(/^[A-Z][a-z]+ [a-z]+/, name)); }); const n = a.querySelector(".ui-step span"); if (n) n.textContent = "2"; };
    set(tiles[0], "Veg thali", "Dal, seasonal sabzi, rice, 2 roti, salad", "₹125", "00"); set(tiles[1], "Non veg thali", "Chicken curry, dal, rice, 2 roti, salad", "₹225", "09");
    c.style.height = "auto"; const list = c.querySelector<HTMLElement>(".ui-list")!; list.style.height = "auto";
    if (t.where === "first") mains.before(c); else mains.after(c);
    await Promise.all([...c.querySelectorAll("img")].map((i) => i.decode().catch(() => undefined)));
    if (t.bar) { const w = document.createTreeWalker(document.querySelector(".ui-cart")!, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const x = w.currentNode as Text; if (/₹/.test(x.data)) x.data = x.data.replace(/\d+ items? · ₹\d+/, t.bar).replace(/^₹\d+$/, t.bar.split("· ")[1]); } }
    const sc = document.querySelector<HTMLElement>(".ui-scroll")!; sc.scrollTop = 0; await new Promise((r) => setTimeout(r, 600)); if (t.scroll) { sc.scrollTop = c.offsetTop - 170; await new Promise((r) => setTimeout(r, 500)); }
    const r = c.getBoundingClientRect(), hs = [...c.querySelectorAll(".ui-tile")].map((a) => Math.round(a.getBoundingClientRect().height)), m = mains.querySelector(".ui-tile")!.getBoundingClientRect();
    return { block: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], tiles: hs, mainsTile: Math.round(m.height), mainsY: Math.round(mains.getBoundingClientRect().y), top: Math.round(document.querySelector(".ui-top")!.getBoundingClientRect().height), nav: [...document.querySelectorAll("nav, .ui-tabs, .ui-bottom")].map((e) => Math.round(e.getBoundingClientRect().y)) };
  }, t);
}
for (const [k, t] of Object.entries({ A: { where: "first" }, B: { where: "after" }, B2: { where: "after", scroll: true } } as Record<string, Th>)) test(`th-${k}-d`, async ({ context, page }) => { await open(context, page, "v3-m-top-d"); await here(page);
  const info = await thali(page, t); await page.waitForTimeout(500); await page.screenshot({ path: `${TH}/new-${k}-d.png` }); writeFileSync(`${TH}/new-${k}-d.json`, JSON.stringify(info)); });
test("th-x-probe", async ({ context, page }) => { await open(context, page, "v3-m-top-d", (n) => { n.state.menu = (n.state.menu as { id: string }[]).map((d) => (d.id === "d3" ? { ...d, available: false } : d)); }); await here(page);
  const k = page.locator("article.ui-tile", { hasText: "Khichdi" }); await k.scrollIntoViewIfNeeded(); await k.locator("button.ui-add").click(); await page.waitForTimeout(400);
  const out = await page.evaluate(() => { const f = (t: string) => [...document.querySelectorAll("article.ui-tile")].find((a) => a.textContent!.includes(t))!.outerHTML.replace(/<svg.*?<\/svg>/g, "<svg/>").replace(/src="[^"]*"/g, "").slice(0, 1500); return f("Khichdi") + "\n\n" + f("Kadhi") + "\n\nBAR " + [...document.querySelectorAll(".frame > *")].map((e) => e.className + ":" + e.textContent!.slice(0, 60)).join(" || "); });
  writeFileSync(`${TH}/probe.txt`, out); });

const shot = async (page: Page, name: string, info: object) => { await page.waitForTimeout(600); await page.screenshot({ path: `${TH}/fin/${name}.png` }); writeFileSync(`${TH}/fin/${name}.json`, JSON.stringify(info)); };
const off = (id: string) => (n: Net) => { n.state.menu = (n.state.menu as { id: string }[]).map((d) => (d.id === id ? { ...d, available: false } : d)); };
for (const [v, base] of [["d", "v3-m-top-d"], ["n", "v3-m-top-n"], ["s", "v3-m-360"]] as const) {
  test(`tf-top-${v}`, async ({ context, page }) => { await open(context, page, base); await here(page); await shot(page, `t1-top-${v}`, await thali(page, { where: "first" })); });
  test(`tf-today-${v}`, async ({ context, page }) => { await open(context, page, base); await here(page); await shot(page, `t0-today-${v}`, {}); });
}
for (const v of ["d", "n"]) {
  test(`tf-count-${v}`, async ({ context, page }) => { await open(context, page, `v3-m-top-${v}`); await here(page); const k = page.locator("article.ui-tile", { hasText: "Khichdi" }); await k.scrollIntoViewIfNeeded(); await k.locator("button.ui-add").click(); await page.getByRole("button", { name: "More Khichdi" }).click(); await page.waitForTimeout(300);
    await shot(page, `t2-count-${v}`, await thali(page, { where: "first", from: [3, 1], bar: "2 items · ₹250" })); });
  test(`tf-sold-${v}`, async ({ context, page }) => { await open(context, page, `v3-m-top-${v}`, off("d4")); await here(page); await shot(page, `t3-sold-${v}`, await thali(page, { where: "first", from: [3, 1] })); });
  test(`tf-none-${v}`, async ({ context, page }) => { await open(context, page, `v3-m-top-${v}`, (n) => { n.state.menu = (n.state.menu as { id: string }[]).filter((d) => d.id !== "d0"); }); await here(page); await shot(page, `t4-none-${v}`, {}); });
}
// ---- CR-0197 addition (owner, 2 Jan 2027): in a closed kitchen the Thali section is first too ----
const shut = (n: Net) => { n.state.kitchens = (n.state.kitchens as object[]).map((k) => ({ ...k, open: false })); };
for (const [v, base, w, h] of [["d", "zp-013g-d", 412, 915], ["n", "zp-013g-n", 412, 915], ["s", "zp-013g-d", 360, 640]] as const) {
  test(`tc-closed-${v}`, async ({ context, page }) => { await open(context, page, base, shut); await here(page); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400); await page.screenshot({ path: `${TH}/fin/t0-closed-today-${v}.png` });
    const info = await page.evaluate(async () => { const blocks = [...document.querySelectorAll(".ui-scroll > div")].filter((d) => d.querySelector(":scope > .ui-section")) as HTMLElement[]; const th = blocks.find((b) => b.querySelector("h2")!.textContent === "Thali")!; const was = blocks.map((b) => b.querySelector("h2")!.textContent);
      blocks[0].before(th); th.querySelectorAll("img").forEach((i) => { i.loading = "eager"; }); await Promise.all([...th.querySelectorAll("img")].map((i) => i.decode().catch(() => undefined))); document.querySelector<HTMLElement>(".ui-scroll")!.scrollTop = 0; await new Promise((r) => setTimeout(r, 500));
      const now = ([...document.querySelectorAll(".ui-scroll > div")].filter((d) => d.querySelector(":scope > .ui-section")) as HTMLElement[]).map((b) => b.querySelector("h2")!.textContent); const r = th.getBoundingClientRect(), t = th.querySelector(".ui-tile")!.getBoundingClientRect();
      return { was, now, block: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], tile: Math.round(t.height), top: Math.round(document.querySelector(".ui-top")!.getBoundingClientRect().height) }; });
    await shot(page, `t5-closed-${v}`, info); });
}
