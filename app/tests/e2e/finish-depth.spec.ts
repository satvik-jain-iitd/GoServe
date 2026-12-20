// Finishing layer (owner, 1 Dec: "not at any cost" a layout change). The depth rules live in one @layer gs-depth in ui.css.
// On 11 key screens of the four apps, every visible box is measured with the layer and again after the layer is deleted
// from the live style sheet: the boxes must be equal. The layer must also really paint (a shadow shows), or the test means nothing.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { NINE, STEPS, screens } from "./screensSteps";
import { SESSION, order, setup } from "./helpers";

const PICK = ["welcome", "menu", "bill", "orders", "eta-big", "deliver-to", "declined", "order-sheet", "add-kitchen", "edit-kitchen"];

// The menu's category card (owner, B1) is the one approved layout change: its lists and section heads are left out of the equal check
// and measured by their own test below.
const boxes = (page: Page) => page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => !e.closest(".ui-list, .ui-section") && !e.querySelector(".ui-list")).flatMap((e) => {
  const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  if (!r.width || !r.height || s.visibility === "hidden") return [];
  return [`${e.tagName}.${e.className} ${Math.round(r.x * 2) / 2},${Math.round(r.y * 2) / 2} ${Math.round(r.width * 2) / 2}x${Math.round(r.height * 2) / 2}`];
}));
// Finite animations end; a looping one (the welcome hint) is held still, or its moving box would differ between the two reads.
const settle = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready;
  const all = document.getAnimations(), loop = all.filter((a) => a.effect?.getTiming().iterations === Infinity);
  loop.forEach((a) => { a.pause(); a.currentTime = 0; });
  await Promise.all(all.filter((a) => !loop.includes(a)).map((a) => a.finished.catch(() => undefined)));
});
const shadows = (page: Page) => page.evaluate(() => [...document.querySelectorAll(".ui-slip, .ui-mapcard, .ui-locrow, .ui-card-btn, .ui-dropcode, .ui-declined, .ui-btn.bar, .ui-undo-bar")].filter((e) => getComputedStyle(e).boxShadow !== "none").length);
const dropLayer = (page: Page) => page.evaluate(() => {
  let gone = 0;
  for (const sheet of [...document.styleSheets]) {
    let rules: CSSRuleList; try { rules = sheet.cssRules; } catch { continue; }
    for (let i = rules.length - 1; i >= 0; i--) if (rules[i] instanceof CSSLayerBlockRule && ["gs-depth", "gs-glass"].includes((rules[i] as CSSLayerBlockRule).name)) { sheet.deleteRule(i); gone++; }
  }
  return gone;
});
const compare = async (page: Page, name = "") => {
  // The start cover of card CR-0001 to CR-0005 leaves by a timer after its fade; wait for it to go, or the two reads see different boxes.
  await expect(page.locator(".ui-start")).toHaveCount(0, { timeout: 10_000 });
  await settle(page);
  const before = await boxes(page), painted = await shadows(page);
  const shot = process.env.DEPTH_SHOTS;   // DEPTH_SHOTS=<dir>: the before and after pictures for the PR body
  if (shot) await page.screenshot({ path: `${shot}/${name}-after.png` });
  expect(await dropLayer(page)).toBe(2);   // both layers (depth and glass) were there and are now gone
  await settle(page);
  if (shot) await page.screenshot({ path: `${shot}/${name}-before.png` });
  expect(await boxes(page)).toEqual(before);
  return painted;
};

let painted = 0;
for (const name of PICK) {
  test(`D-${name}: every box is the same with and without the depth layer`, async ({ page, context }) => {
    const s = screens.find((x) => x.name === name)!;
    await page.clock.install({ time: NINE });
    await page.setViewportSize(process.env.DEPTH_SHOTS ? { width: 390, height: 844 } : { width: s.width, height: s.height });
    await STEPS[s.step](context, page, s.path);
    painted += await compare(page, name);
  });
}

test("D-rider: the pick-up screen is the same with and without the depth layer", async ({ page, context }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const net = await setup(context, page, [{ ...order("ready"), rider_id: SESSION, customer_name: "Rahul Verma", customer_phone: "9876543210" }]);
  net.state.kitchens = [{ id: "k", name: "Tau Ka Dhaba", address: "C-4, Lajpat Nagar II", phone: "9876500000", pin_codes: ["110016"], open: true, active: true, opens_at: null, closes_at: null }];
  await page.goto("/rider/");
  await expect(page.getByRole("button", { name: "Pick up 0f0f0f0f" })).toBeVisible();
  painted += await compare(page);
});

test("D-menu-card: each menu category is one white card, the rows 16 px inside its edge, no line under the last row (owner, B1)", async ({ page, context }) => {
  const s = screens.find((x) => x.name === "menu")!;
  await page.clock.install({ time: NINE });
  await page.setViewportSize({ width: 390, height: 844 });
  await STEPS[s.step](context, page, s.path);
  const m = await page.locator(".ui-list").first().evaluate((l) => {
    const card = getComputedStyle(l, "::before"), lr = l.getBoundingClientRect(), tiles = l.querySelectorAll(".ui-tile");
    const t = tiles[0].getBoundingClientRect(), last = getComputedStyle(tiles[tiles.length - 1]);
    const probe = document.createElement("i"); probe.style.background = "var(--gs-raised)"; document.body.append(probe); const raised = getComputedStyle(probe).backgroundColor; probe.remove();
    return { raised, inset: card.left, radius: card.borderTopLeftRadius, shadow: card.boxShadow !== "none", bg: card.backgroundColor, rowIn: t.left - (lr.left + parseFloat(card.left)), lastLine: last.borderBottomStyle };
  });
  expect(m.inset).toBe("12px");
  expect(m.radius).toBe("10px");
  expect(m.shadow).toBe(true);
  expect(m.bg).toBe(m.raised);   // the card surface is the raised token
  expect(m.rowIn).toBe(16);
  expect(m.lastLine).toBe("none");
});

test.afterAll(() => { expect(painted, "the layer paints a shadow on at least one screen").toBeGreaterThan(0); });

// Glass (owner, 1 Dec; QA plan): a 12 px frosted lip under the header and over the foot. A pseudo element, so no box moves (the tests above drop
// both layers and compare every box). A phone under 2 GB gets no glass.
const lip = (page: Page) => page.evaluate(() => {
  const head = document.querySelector(".ui-top, .ui-head")!, foot = document.querySelector(".ui-tabs, .ui-bottom")!;
  const a = getComputedStyle(head, "::after"), b = getComputedStyle(foot, "::before");
  return { head: [a.content, a.height, a.pointerEvents, a.backdropFilter], foot: [b.content, b.height, b.pointerEvents, b.backdropFilter] };
});
const menu = async (page: Page, context: BrowserContext) => {
  const s = screens.find((x) => x.name === "menu")!;
  await page.clock.install({ time: NINE });
  await STEPS[s.step](context, page, s.path);
  await settle(page);
};
test("G-lip: the menu header carries a 12 px frosted lip that takes no tap; the foot's lip is replaced by the scroll cue (CR-0024)", async ({ page, context }) => {
  await menu(page, context);
  const glass = ['""', "12px", "none", "blur(10px)"];
  const l = await lip(page);
  expect(l.head).toEqual(glass);
  expect(l.foot[0]).toBe("none");   // CR-0024 (review 10 Dec): the edge shadow and See below (lib/scrollEdges.ts) take the foot lip's place
});
test("G-noglass: a phone with under 2 GB gets no glass, only the solid colours", async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(navigator, "deviceMemory", { get: () => 1 }));
  await menu(page, context);
  expect(await page.evaluate(() => document.documentElement.classList.contains("gs-noglass"))).toBe(true);
  expect((await lip(page)).head[0]).toBe("none");
});
