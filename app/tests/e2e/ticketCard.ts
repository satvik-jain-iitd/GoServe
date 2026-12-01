// Story 1899 (P1, owner 1 Dec 2026): the kitchen ticket is a whole card, not a white box with the words on its edge. Measured in a real browser; glass on and off.
// Also in WebKit (ticket-card.webkit.spec.ts re-exports these). The glass lip is in glass-lip.spec.ts.
import { test, expect, type Page } from "@playwright/test";
import { order, setup } from "./helpers";
import { lipsOverContent } from "./lipMeasure";

const T0 = new Date(2026, 10, 23, 20, 0, 0);
const at = (m: number) => new Date(2026, 10, 23, 19, 50 + m).toISOString();
export async function openKitchen(page: Page, context: any, orders: object[], tab = "New") {
  await page.clock.install({ time: T0 });
  const net = await setup(context, page, orders);
  net.state.kitchen = "k-1";
  await page.goto("/kitchen/");
  if (tab !== "New") await page.getByRole("button", { name: tab, exact: true }).click();
  await expect(page.locator(".ui-ticket, .ui-declined").first()).toBeVisible();
  return net;
}
/** For each ticket: how far the first text starts inside the box, the corner, the shadow, a bottom line, and the gap to the next ticket. */
export const measure = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".ui-ticket")].map((el, i, all) => {
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
  const kids = [...el.querySelectorAll<HTMLElement>("*")].filter((k) => k.children.length === 0 && (k.textContent ?? "").trim());
  const left = Math.min(...kids.map((k) => k.getBoundingClientRect().left)) - r.left;
  const right = r.right - Math.max(...kids.map((k) => k.getBoundingClientRect().right));
  const next = all[i + 1]?.getBoundingClientRect();
  return { left, right, radius: parseFloat(cs.borderTopLeftRadius), shadow: cs.boxShadow, line: parseFloat(cs.borderBottomWidth), gap: next ? next.top - r.bottom : 99, bg: cs.backgroundColor };
}));


export function ticketCard() {
  const CASES: [string, string, string, object[]][] = [
    ["New", "New", "placed", [order("placed", at(0), at(0)), { ...order("placed", at(1), at(1)), id: "0e0e0e0e-0000-0000-0000-000000000002" }]],
    ["Cooking", "Cooking", "preparing", [order("preparing", at(0), at(0))]],
    ["Ready", "Cooking", "ready", [order("ready", at(0), at(0))]],
    ["Cancelled by the customer", "Cooking", "cancelled", [order("preparing", at(0), at(0)), { ...order("cancelled", at(2), at(1)), id: "0e0e0e0e-0000-0000-0000-000000000003", cancelled_by: "customer" }]],
  ];
  for (const glass of ["on", "off"]) for (const [name, tab, status, orders] of CASES) {
    test(`S1 a ${name} ticket is a whole card, glass ${glass}: text at least 12 px inside, a corner, a shadow, no bottom line, a gap to the next`, async ({ page, context }) => {
      await page.addInitScript((g) => { if (g === "off") document.documentElement.classList.add("gs-noglass"); }, glass);
      await openKitchen(page, context, orders, tab);
      const rows = await measure(page);
      expect(rows.length).toBeGreaterThan(0);
      for (const t of rows) {
        expect(t.left, `${name} left`).toBeGreaterThanOrEqual(12);
        expect(t.right, `${name} right`).toBeGreaterThanOrEqual(12);
        expect(t.radius, `${name} corner`).toBeGreaterThan(0);
        expect(t.shadow, `${name} shadow`).not.toBe("none");
        expect(t.line, `${name} bottom line`).toBe(0);
        expect(t.gap, `${name} gap`).toBeGreaterThanOrEqual(8);
      }
    });
  }


  test("S2 at rest the frosted lip under the header does not lie over the first ticket", async ({ page, context }) => {
    await openKitchen(page, context, [order("placed", at(0), at(0))]);
    await page.waitForTimeout(250);
    expect(await lipsOverContent(page)).toEqual([]);
  });
}
