// The whole R-B mechanism on a real page: the helper, the gate's own measure and compare.
import { expect, test, type Page } from "@playwright/test";
import { compare, measure, ref, type Measured } from "./locked";
import { INK, ownLines, tagLines, V3B_MISSING } from "./only";

const tag = (o: { text?: string; x?: number; w?: number; css?: string } = {}) => `<span class="gs-kitchen-tag" style="position:absolute;left:${o.x ?? 209}px;top:304px;width:${o.w ?? 117}px;height:24px;box-sizing:border-box;background:white;border:1px solid rgb(var(--edge));border-radius:6px;font:600 12px/14px 'Helvetica Neue';color:rgb(var(--ink));white-space:nowrap;padding:4px 9px;${o.css ?? ""}">${o.text ?? "GoServe Kitchen"}</span>`;
// the drawing's colours as the bare page's own variables
const VARS = `<style>:root{--ink:${INK.day};--edge:225,230,221;--paper:255,255,255}</style>`;
async function put(page: Page, html: string) { await page.setContent(`<body style="margin:0;width:412px;height:915px;background:gainsboro">${VARS}${html}</body>`); }
const run = async (page: Page) => { const { known } = await tagLines(page, false, 209, 304); const got = await measure(page); return compare({ ...got, text: [], boxes: [], pics: [], ctl: [] } as Measured, got, { known }); };
test.use({ actionTimeout: 1_000 });
test.describe.configure({ timeout: 60_000 });

test("the known tag alone leaves nothing", async ({ page }) => { await put(page, tag()); expect(await run(page)).toEqual([]); });
for (const [what, html, why] of [["wrong text", tag({ text: "GoServe Kitchem" }), /toHaveText/], ["missing", "", /toHaveCount/], ["hidden by visibility", tag({ css: "visibility:hidden" }), /toBeVisible/], ["hidden by opacity", tag({ css: "opacity:0" }), /measured once/], ["not shown", tag({ css: "display:none" }), /toBeVisible/], ["moved 5 px", tag({ x: 214 }), /out of bounds/], ["4 px wider", tag({ w: 121 }), /out of bounds/], ["twice", tag() + tag({ x: 20 }), /toHaveCount/]] as const)
  test(`${what}: refused`, async ({ page }) => { await put(page, html); await expect(run(page)).rejects.toThrow(why); });
test("another box of the same size, and other words the same, are still reported", async ({ page }) => {
  await put(page, tag() + `<div style="position:absolute;left:20px;top:500px;width:117px;height:24px;box-sizing:border-box;background:white;border:1px solid rgb(var(--edge))"></div><p style="position:absolute;left:20px;top:600px;font:600 12px 'Helvetica Neue'">GoServe Kitchen</p>`);
  const lines = await run(page); expect(lines.filter((l) => l.startsWith("box extra: 20,500 117×24"))).toHaveLength(1); expect(lines.filter((l) => /^words extra: “GoServe Kitchen” at 20,/.test(l))).toHaveLength(1);
});
for (const [what, html] of [["wrong price", "wrong"], ["second price elsewhere", ""]] as const) test(`price, ${what}`, async ({ page }) => {
  const price = (v: string, y: number) => `<p style="position:absolute;left:28px;top:${y}px;margin:0;width:39px;height:22px;font:600 17px/22px 'DM Mono';color:rgb(var(--ink));white-space:nowrap" ${y === 795 ? 'id="one"' : ""}>${v}</p>`;
  await put(page, html ? price("₹90", 795) : price("₹100", 795) + price("₹100", 500));
  const own = () => ownLines(page, page.locator("#one"), { text: "₹100", night: false, font: [17, "600", "DM Mono"], words: [[27, 794, 30, 18], [29, 798, 42, 23]] });   // wider bounds: this bare page has no DM Mono
  if (html) return expect(own()).rejects.toThrow(/toHaveText/);
  const { known } = await own(), got = await measure(page);
  expect(compare({ ...got, text: [], boxes: [], pics: [], ctl: [] } as Measured, got, { known })).toHaveLength(1);
});

// a child, so that the gate's measure sees both boxes (a sibling on top would hide the words, one below would be covered)
const twin = `<i style="position:absolute;inset:-1px;box-sizing:border-box;border:1px solid rgb(var(--edge));border-radius:6px"></i>`;
for (const [what, html, why] of [
  ["wrong text colour", tag({ css: "color:red" }), /text colour/], ["half opacity", tag({ css: "opacity:.5" }), /text colour|opacity/], ["a slightly faded parent", `<div style="opacity:.96">${tag()}</div>`, /opacity/],
  ["see-through ground", tag({ css: "background:rgba(var(--paper),.5)" }), /tag ground/], ["square corners", tag({ css: "border-radius:0" }), /tag corner/], ["a shadow", tag({ css: "box-shadow:0 2px 6px black" }), /tag shadow/],
  ["the same words on top of it", tag() + tag().replace("gs-kitchen-tag", "other"), /one element with these words/], ["the same box drawn twice", tag({ text: `GoServe Kitchen${twin}` }), /one painted box/],
] as const) test(`${what}: refused`, async ({ page }) => { await put(page, html); await expect(run(page)).rejects.toThrow(why); });
test("a change after the check is refused at the last comparison", async ({ page }) => {
  await put(page, tag()); const { still } = await tagLines(page, false, 209, 304); await still();
  await page.locator(".gs-kitchen-tag").evaluate((e) => { e.style.left = "209.8px"; });
  await expect(still()).rejects.toThrow(/as it was checked/);
});
for (const [what, css, why] of [["wrong colour", "color:red", /text colour/], ["half opacity", "opacity:.5", /text colour|opacity/]] as const) test(`price, ${what}: refused`, async ({ page }) => {
  await put(page, `<p id="one" style="position:absolute;left:28px;top:795px;margin:0;width:39px;height:22px;font:600 17px/22px 'DM Mono';color:rgb(var(--ink));white-space:nowrap;${css}">₹100</p>`);
  await expect(ownLines(page, page.locator("#one"), { text: "₹100", night: false, font: [17, "600", "DM Mono"], words: [[27, 794, 30, 18], [29, 798, 42, 23]] })).rejects.toThrow(why);
});
test("the drawing's own missing-box line is named whole and once", () => {
  const want = ref("v3b-009-360")!;
  expect(compare(want, { ...want, boxes: [] }).filter((l) => l === V3B_MISSING)).toHaveLength(1);
});
