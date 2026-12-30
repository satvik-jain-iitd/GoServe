// Story 2052, temporary. Added to the locked specs of a throwaway copy by run.mjs. It records; it changes one thing only:
// in arm n-b, for the eight tests, Notification.permission answers "default".
import { expect, test as current, type Page } from "@playwright/test";
import { appendFileSync } from "node:fs";
import { join } from "node:path";

const EIGHT = /^(ai-c-you-[dns]|mm-029a-[dn]|zp-030-d|v3-007-(d|360)):/;
const mode = () => process.env.DIAG_MODE ?? "";
const log = (file: string, row: object) => appendFileSync(join(process.env.DIAG_OUT!, file), `${JSON.stringify(row)}\n`);
const state = async (page: Page) => page.evaluate(async () => ({
  atStart: (window as unknown as { __diagStart?: string }).__diagStart, permission: typeof Notification === "undefined" ? "no api" : Notification.permission,
  permissionsApi: await navigator.permissions.query({ name: "notifications" }).then((p) => p.state, (e) => String(e)),
  secure: isSecureContext, serviceWorker: "serviceWorker" in navigator, controller: !!navigator.serviceWorker?.controller,
  askStep: document.body.innerText.includes("Get order alerts"), blockedLine: document.body.innerText.includes("Blocked for GoServe"),
}));

// Text with a rupee sign, the kitchen label, and whatever stands where the unmatched lines were.
async function elements(page: Page) {
  const found = await page.evaluate(() => {
    const out: object[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let id = 0;
    while (walk.nextNode()) {
      const node = walk.currentNode as Text, el = node.parentElement!;
      if (!/₹|GoServe Kitchen/.test(el.textContent ?? "") || !el.getClientRects().length) continue;
      if (el.dataset.diag === undefined) el.dataset.diag = String(id++);
      const s = getComputedStyle(el), r = el.getBoundingClientRect(), box = el.parentElement!.getBoundingClientRect(), range = document.createRange();
      const chars = [...node.data].map((c, i) => { range.setStart(node, i); range.setEnd(node, i + 1); return [c, Math.round((range.getClientRects()[0]?.width ?? 0) * 100) / 100]; });
      out.push({ id: el.dataset.diag, data: JSON.stringify(node.data), chars, tag: el.tagName, cls: el.className, role: el.closest("[role],button,a")?.getAttribute("role") ?? el.closest("button,a")?.tagName ?? "",
        row: (el.closest("li,button,a,[class]")?.parentElement?.textContent ?? "").slice(0, 120), rect: [r.x, r.y, r.width, r.height], parent: [box.x, box.y, box.width, box.height],
        style: [s.fontFamily, s.fontWeight, s.fontSize, s.letterSpacing, s.whiteSpace, s.textDecorationLine] });
    }
    return out as { id: string }[];
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  for (const row of found) {
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `[data-diag="${row.id}"]` });
    Object.assign(row, { fonts: nodeId ? (await cdp.send("CSS.getPlatformFontsForNode", { nodeId })).fonts : [] });
  }
  return found;
}

export async function diagSample(page: Page, line: string | undefined, opacity: number): Promise<number> {
  if (mode() !== "r1") return opacity;
  const seen = await page.evaluate(() => {
    const cap = document.querySelector<HTMLElement>(".ui-reel-cap");
    return { fakeNow: Date.now(), slide: document.querySelector<HTMLImageElement>(".ui-reel > img.on")?.getAttribute("src"), cap: cap?.innerText,
      animations: cap?.getAnimations().map((a) => ({ time: a.currentTime, state: a.playState, name: (a as CSSAnimation).animationName })) };
  });
  const { title, repeatEachIndex, workerIndex } = current.info();
  log("reel.jsonl", { title, repeat: repeatEachIndex, worker: workerIndex, wallMs: performance.now(), line, opacity, ...seen });
  return opacity;
}

type You = { open: (c: never, p: never, name: string) => Promise<unknown>; you: (p: never) => Promise<unknown> };
export function diag(test: typeof import("@playwright/test").test, you?: You) {
  test.beforeEach(async ({ context }, info) => {
    await context.addInitScript(() => { (window as unknown as { __diagStart: string }).__diagStart = typeof Notification === "undefined" ? "no api" : Notification.permission; });
    if (mode() === "n-b" && EIGHT.test(info.title)) await context.addInitScript(() => { Object.defineProperty(Notification, "permission", { get: () => "default", configurable: true }); });
  });
  if (you) test("diag-control: a blocked phone still sees the blocked line", async ({ context, page }) => {
    await you.open(context as never, page as never, "ai-c-you-d"); await you.you(page as never);
    expect(await page.evaluate(() => Notification.permission)).toBe("denied");
    await expect(page.getByText("Blocked for GoServe.")).toBeVisible();
  });
  test.afterEach(async ({ page }, info) => {
    const row = { mode: mode(), title: info.title, status: info.status };
    if (mode().startsWith("n-")) log("notification.jsonl", { ...row, fixture: mode() === "n-b" && EIGHT.test(info.title), ...(await state(page)) });
    if (mode() === "capture") log("elements.jsonl", { ...row, elements: await elements(page) });
  });
}
