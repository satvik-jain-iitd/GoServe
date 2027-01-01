// The live order on the menu: the capsule the app already has (story 1895), never drawn on the locked board, with the owner's asks of 1 Jan 2027: Delivered stays, and a swipe shows the other orders.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { order } from "/home/claude/gs-fix/app/tests/e2e/helpers";
import { menu12 } from "/home/claude/gs-fix/app/tests/e2e/locked/menu12";
import { phoneOf } from "/home/claude/gs-fix/app/tests/e2e/locked/moment";
const OUT = "/home/claude/work/still/pill", NINE = new Date("2026-12-24T09:00:00+05:30"), T = "2026-12-24T03:20:00Z";
const I: Record<string, string> = {
  placed: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  cooking: '<path d="M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M3 10h18M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2"/>',
  ready: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  way: '<circle cx="6" cy="17" r="2.6"/><circle cx="18" cy="17" r="2.6"/><path d="M8.6 17h6.8"/><path d="M15.4 17l-2-8H11"/><path d="M3.4 17c0-3 2-5 5-5h3.4"/><path d="M15 9h3l1.5 3"/>',
  door: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  declined: '<circle cx="12" cy="12" r="8.5"/><path d="M7.3 10.700c.9.500 1.900.300 2.900-.700M16.700 10.700c-.9.500-1.900.300-2.900-.700"/><path d="M8.700 16.400c.9-1.400 2-2 3.300-2s2.400.6 3.300 2"/>',
  delivered: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12.400l2.800 2.800L16.200 9.600"/>',
};
type Pill = [state: string, head: string, sub: string];
async function menu(context: BrowserContext, page: Page, name: string, cart = false) {
  await page.clock.install({ time: NINE });
  await menu12(context, page, {}, [order("preparing", T, T)]); await phoneOf(context, page, name);
  await page.goto("/customer/"); await expect(page.locator(".ui-open")).toHaveCount(0, { timeout: 10_000 });
  const back = page.getByRole("button", { name: "Back to menu" }).first(); if (await back.isVisible().catch(() => false)) await back.click();
  await expect(page.getByRole("button", { name: "Rajma chawal details" })).toBeVisible(); await expect(page.locator(".ui-capsule")).toBeVisible();
  if (cart) await page.getByRole("button", { name: "Add Rajma chawal" }).click();
  await page.waitForTimeout(700);
}
async function draw(page: Page, name: string, pills: Pill[], at = 0) {
  await page.evaluate(({ pills, at, I }) => {
    const slot = document.querySelector<HTMLElement>(".ui-capsule-slot")!, first = slot.querySelector<HTMLElement>(".ui-capsule")!;
    const set = (el: HTMLElement, [state, head, sub]: [string, string, string]) => { el.dataset.state = state; el.querySelector("svg")!.innerHTML = I[state]; el.querySelector("b")!.textContent = head; el.querySelector(".ui-capsule-words span")!.textContent = sub; };
    const many = pills.length > 1, lift = many ? 10 : 0;
    set(first, pills[at] as [string, string, string]); if (lift) first.style.bottom = `calc(var(--gs-space-3) + var(--gs-cue-lift, 0px) + ${lift}px)`;
    const side = (p: [string, string, string], right: boolean) => { const c = first.cloneNode(true) as HTMLElement; set(c, p); c.style.transform = "none"; c.style.left = right ? "calc(100% - 16px)" : "auto"; if (!right) c.style.right = "calc(100% - 16px)"; c.style.opacity = "0.8"; slot.append(c); };
    if (many && at + 1 < pills.length) side(pills[at + 1] as [string, string, string], true);
    if (many && at > 0) side(pills[at - 1] as [string, string, string], false);
    if (many) { const d = document.createElement("div"); d.style.cssText = "position:absolute;left:0;right:0;bottom:calc(var(--gs-cue-lift, 0px) + 7px);display:flex;justify-content:center;gap:6px"; pills.forEach((_, i) => { const s = document.createElement("i"); s.style.cssText = `width:${i === at ? 16 : 6}px;height:6px;border-radius:3px;background:var(--md-primary);opacity:${i === at ? 1 : 0.35}`; d.append(s); }); slot.append(d); }
  }, { pills, at, I });
  await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}/${name}.png` });
}
const P: Record<string, Pill> = { placed: ["placed", "Order placed", "32 min"], cooking: ["cooking", "Cooking now", "24 min"], ready: ["ready", "Food is ready", "14 min"], way: ["way", "On the way", "8 min"], door: ["door", "At your door", "Ravi is outside"], declined: ["declined", "Order not taken", "Tap to see why"], delivered: ["delivered", "Delivered", "Tap to tell us how it was"] };
for (const k of Object.keys(P)) test(`pl-${k}-d`, async ({ context, page }) => { await menu(context, page, `pl-${k}-d`); await draw(page, `pl-${k}-d`, [P[k]]); });
for (const k of ["placed", "delivered"]) test(`pl-${k}-n`, async ({ context, page }) => { await menu(context, page, `pl-${k}-n`); await draw(page, `pl-${k}-n`, [P[k]]); });
test("pl-two-a-d", async ({ context, page }) => { await menu(context, page, "pl-two-a-d"); await draw(page, "pl-two-a-d", [P.placed, P.way], 0); });
test("pl-two-b-d", async ({ context, page }) => { await menu(context, page, "pl-two-b-d"); await draw(page, "pl-two-b-d", [P.placed, P.way], 1); });
test("pl-three-d", async ({ context, page }) => { await menu(context, page, "pl-three-d"); await draw(page, "pl-three-d", [P.placed, P.way, P.delivered], 1); });
test("pl-two-a-n", async ({ context, page }) => { await menu(context, page, "pl-two-a-n"); await draw(page, "pl-two-a-n", [P.placed, P.way], 0); });
test("pl-cart-d", async ({ context, page }) => { await menu(context, page, "pl-cart-d", true); await draw(page, "pl-cart-d", [P.placed, P.way], 0); });
test("pl-two-a-s", async ({ context, page }) => { await menu(context, page, "pl-two-a-s"); await draw(page, "pl-two-a-s", [P.placed, P.way], 0); });
