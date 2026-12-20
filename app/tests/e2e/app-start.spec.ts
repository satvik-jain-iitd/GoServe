// Design review, SCREEN-001 (owner, 9 Dec 2026): how the customer app opens. Cards CR-0001 to CR-0005.
// CR-0005 every open shows the GoServe name, never the pin and ring; the name fades out as the next screen fades in.
// CR-0001 a start with no answer for 4 s shows two lines and Try again under the name.
// CR-0002 no network at open on a signed-in phone: the one no-internet screen, and the saved sign-in is kept (the sign-in screen used to show).
// CR-0003 the first open of a phone: the name, then the thali builds once, then the card and the buttons. Once per phone; a tap skips it and presses nothing.
// CR-0004 the thali starts only when its seven pictures have arrived; after 3 s the open goes on without the build and the intro plays next time.
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { setup } from "./helpers";
import { signinSetup } from "./signin-steps";

test.use({ serviceWorkers: "block" });   // every request is the page's own, so a held or refused request is held or refused for certain

const startEl = (page: Page) => page.locator(".ui-start");
const welcome = (page: Page) => page.locator("main.ui-welcome");
const google = (page: Page) => page.getByRole("button", { name: "Continue with Google" });
const seen = (page: Page) => page.evaluate(() => window.localStorage.getItem("gs_intro_seen"));
// What was on screen, frame by frame, from the page's first frame: the start, its fade out, the pin and ring, the app's own screen.
const watch = (context: BrowserContext) => context.addInitScript(() => {
  const log: { t: number; k: string }[] = []; (window as unknown as { __log: typeof log }).__log = log;
  const tick = () => {
    const s = document.querySelector(".ui-start");
    const k = [s ? (s.classList.contains("out") ? "start-out" : "start") : "", document.querySelector(".ui-wait") ? "ring" : "", document.querySelector("main.frame > :not(.ui-start), .frame > :not(.ui-start)") ? "screen" : ""].filter(Boolean).join("+") || "empty";
    if (log[log.length - 1]?.k !== k) log.push({ t: Math.round(performance.now()), k });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const logOf = (page: Page) => page.evaluate(() => (window as unknown as { __log: { t: number; k: string }[] }).__log);

test.describe("a later open (card CR-0005)", () => {
  test("Given a signed-in phone, when the app opens, then the name shows first, the pin and ring never does, and the name fades out over the menu", async ({ page, context }) => {
    await setup(context, page);
    await watch(context);
    await page.goto("/customer/");
    await expect(startEl(page)).toHaveAttribute("aria-label", "Loading");
    await expect(startEl(page).locator("img.ui-lockup")).toHaveCount(1);
    await expect(startEl(page)).toHaveCount(0, { timeout: 8000 });
    await expect(page.locator(".menu, [data-screen], main.frame")).not.toHaveCount(0);
    const log = await logOf(page);
    expect(log.some((l) => l.k.includes("ring")), JSON.stringify(log)).toBe(false);
    expect(log.some((l) => l.k.startsWith("start-out")), JSON.stringify(log)).toBe(true);   // it left with its fade, not in one frame
    const first = log.find((l) => l.k.startsWith("start"))!; const gone = log.find((l, i) => i > 0 && !l.k.includes("start"))!;
    expect(gone.t - first.t).toBeGreaterThanOrEqual(700);   // 0.5 s on screen and 0.25 s out, less a frame
  });

  test("Given the name on screen, then it is centred, 62 % of the width and never wider than 300 px", async ({ page, context }) => {
    await setup(context, page);
    await context.route("**/auth/v1/user*", async () => { await new Promise(() => undefined); });
    await page.goto("/customer/");
    await expect(startEl(page)).toHaveClass(/\bnamed\b/);
    await page.waitForTimeout(500);
    const box = await startEl(page).locator("img.ui-lockup").boundingBox(); const vw = page.viewportSize()!;
    expect(Math.abs(box!.width - Math.min(vw.width * 0.62, 300))).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.x + box!.width / 2 - vw.width / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(box!.y + box!.height / 2 - vw.height / 2)).toBeLessThanOrEqual(2);
    expect(await startEl(page).locator("img.ui-lockup").evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
  });

  test("Given reduce motion is on, when the app opens, then the name shows and leaves with no fade out", async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await setup(context, page);
    await watch(context);
    await page.goto("/customer/");
    await expect(startEl(page)).toHaveCount(0, { timeout: 8000 });
    const log = await logOf(page);
    expect(log.some((l) => l.k.startsWith("start")), JSON.stringify(log)).toBe(true);
    expect(log.some((l) => l.k.includes("start-out") || l.k.includes("ring")), JSON.stringify(log)).toBe(false);
  });
});

test.describe("a start that does not answer (card CR-0001)", () => {
  test("Given the sign-in check gets no answer, when 4 s pass, then two lines and Try again show under the name, and Try again opens the app", async ({ page, context }) => {
    await setup(context, page);
    let held = true;
    await context.route("**/auth/v1/user*", async (route) => { if (held) await new Promise(() => undefined); return route.fallback(); });
    await page.goto("/customer/");
    await expect(startEl(page)).toBeVisible();
    await page.waitForTimeout(2500);
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);   // not before 4 s
    await expect(page.getByText("This is taking longer than usual.", { exact: true })).toBeVisible({ timeout: 4000 });
    await expect(page.getByText("Check your network, then try again.", { exact: true })).toBeVisible();
    await expect(page.locator(".ui-wait")).toHaveCount(0);
    const [name, words] = [await startEl(page).locator("img.ui-lockup").boundingBox(), await page.getByText("This is taking longer than usual.", { exact: true }).boundingBox()];
    expect(words!.y).toBeGreaterThan(name!.y + name!.height);   // under the name, which did not move
    held = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("This is taking longer than usual.", { exact: true })).toHaveCount(0);
    await expect(startEl(page)).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByText("Sign in to start")).toHaveCount(0);
  });
});

test.describe("no network at open (card CR-0002)", () => {
  test("Given a signed-in phone and a server that cannot be reached, when the app opens, then the no-internet screen shows, the sign-in is kept, and Try again opens the app", async ({ page, context }) => {
    await setup(context, page);
    await page.goto("/customer/");
    await expect(startEl(page)).toHaveCount(0, { timeout: 8000 });   // a first, good open: the phone now holds a sign-in
    const saved = await page.evaluate(() => Object.keys(window.localStorage).filter((k) => /^sb-.*-auth-token$/.test(k)).map((k) => window.localStorage.getItem(k)));
    expect(saved).toHaveLength(1);
    let down = true;
    await context.route("https://test.supabase.co/**", (route) => (down ? route.abort("internetdisconnected") : route.fallback()));
    await page.reload();
    await expect(page.getByText("Could not connect to the internet.", { exact: true })).toBeVisible({ timeout: 8000 });
    await expect(page.getByText("Sign in to start")).toHaveCount(0);
    await expect(startEl(page)).toHaveCount(0);
    expect(await page.evaluate(() => Object.keys(window.localStorage).filter((k) => /^sb-.*-auth-token$/.test(k)).map((k) => window.localStorage.getItem(k)))).toEqual(saved);
    down = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Could not connect to the internet.", { exact: true })).toHaveCount(0);
    await expect(startEl(page)).toHaveCount(0, { timeout: 8000 });
    await expect(page.getByText("Sign in to start")).toHaveCount(0);
  });

  test("Given a phone with no sign-in to lose and a server that cannot be reached, when the app opens, then the welcome shows as before (stories #1106 to #1108)", async ({ page, context }) => {
    await signinSetup(context, page);
    await context.route("https://test.supabase.co/**", (route) => route.abort("internetdisconnected"));
    await page.goto("/customer/");
    await expect(page.getByRole("heading", { name: "Sign in to start" })).toBeVisible({ timeout: 8000 });
    await expect(page.getByText("Could not connect to the internet.", { exact: true })).toHaveCount(0);
  });
});

test.describe("the first open of a phone (cards CR-0003, CR-0004)", () => {
  test("Given a phone that never opened the app, when it opens, then the name comes first, the thali builds once, the buttons come last, and nothing moves after", async ({ page, context }) => {
    await signinSetup(context, page, { intro: true });
    await page.goto("/customer/");
    await expect(welcome(page)).toHaveAttribute("data-intro", /wait|play/);
    expect(await seen(page)).toBeNull();
    await expect(welcome(page)).toHaveAttribute("data-intro", "play");
    await expect(startEl(page)).toHaveCount(0);   // the name now sits in the welcome's own header, where the start drew it
    const early = await page.evaluate(() => ({
      name: getComputedStyle(document.querySelector("main.ui-welcome header .ui-lockup")!).opacity,
      button: getComputedStyle(document.querySelector("main.ui-welcome .ui-ways > *")!).opacity,
      title: getComputedStyle(document.querySelector("main.ui-welcome .ui-welcome-title")!).opacity,
      inert: document.querySelector("main.ui-welcome .ui-slip")!.hasAttribute("inert"),
    }));
    expect(early).toEqual({ name: "1", button: "0", title: "0", inert: true });   // only the name, and no unseen button can be pressed
    await expect(welcome(page)).not.toHaveAttribute("data-intro", /.*/, { timeout: 9000 });
    expect(await seen(page)).toBe("1");
    await expect(google(page)).toBeVisible();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);   // the loop is gone: the finished thali stands still
    const layers = await page.locator(".ui-thali").locator("img, svg").evaluateAll((es) => es.map((e) => getComputedStyle(e).opacity));
    expect(new Set(layers)).toEqual(new Set(["1"]));
  });

  test("Given the intro was seen, when the app opens again, then the welcome shows whole with no intro", async ({ page, context }) => {
    await signinSetup(context, page);   // a phone that has seen it
    await page.goto("/customer/");
    await expect(google(page)).toBeVisible();
    await expect(welcome(page)).not.toHaveAttribute("data-intro", /.*/);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector("main.ui-welcome .ui-ways > *")!).opacity)).toBe("1");
  });

  test("Given the intro is playing, when the person taps where a button will be, then the intro ends at once and nothing is pressed", async ({ page, context }) => {
    await signinSetup(context, page, { intro: true });
    const authorize: string[] = [];
    await context.route(/test\.supabase\.co\/auth\/v1\/authorize/, (r) => { authorize.push(r.request().url()); return r.fulfill({ status: 200, contentType: "text/html", body: "<p>Google</p>" }); });
    await page.goto("/customer/");
    await expect(welcome(page)).toHaveAttribute("data-intro", "play");
    const at = await google(page).boundingBox();
    await page.mouse.click(at!.x + at!.width / 2, at!.y + at!.height / 2);
    await expect(welcome(page)).not.toHaveAttribute("data-intro", /.*/);
    await expect(google(page)).toBeVisible();
    await page.waitForTimeout(400);
    expect(authorize).toHaveLength(0);
    expect(new URL(page.url()).pathname).toBe("/customer/");
    expect(await seen(page)).toBe("1");
    await google(page).click();   // and now the button works
    await expect.poll(() => authorize.length).toBe(1);
  });

  // The pictures are held by the test and let go by the test, so no step here races a timer.
  const holdThali = async (context: BrowserContext) => {
    let letGo!: () => void; const held = new Promise<void>((done) => { letGo = done; });
    await context.route("**/brand/thali/*.png", async (r) => { await held; return r.fallback(); });
    return letGo;
  };

  test("Given the thali's pictures are late, when the app opens, then only the name shows until they arrive, and the build starts after", async ({ page, context }) => {
    await signinSetup(context, page, { intro: true });
    const letGo = await holdThali(context);
    await page.goto("/customer/");
    await expect(welcome(page)).toHaveAttribute("data-intro", "wait");
    await expect(startEl(page)).toHaveCount(0);
    const waiting = await page.evaluate(() => ({ intro: document.querySelector("main.ui-welcome")!.getAttribute("data-intro"), thali: getComputedStyle(document.querySelector(".ui-thali")!).opacity,
      button: getComputedStyle(document.querySelector("main.ui-welcome .ui-ways > *")!).opacity, name: getComputedStyle(document.querySelector("main.ui-welcome header .ui-lockup")!).opacity,
      moving: document.getAnimations().length }));
    expect(waiting).toEqual({ intro: "wait", thali: "0", button: "0", name: "1", moving: 0 });
    letGo();
    await expect(welcome(page)).toHaveAttribute("data-intro", "play", { timeout: 4000 });
    const loaded = await page.locator(".ui-thali img").evaluateAll((es) => es.filter((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0).length);
    expect(loaded).toBe(7);   // not one frame of the build before all seven are here
  });

  test("Given the thali's pictures have not come after 3 s, when the app opens, then the buttons come up without the build, the thali fades in when it arrives, and the intro plays at the next open", async ({ page, context }) => {
    await signinSetup(context, page, { intro: true });
    const letGo = await holdThali(context);
    await page.goto("/customer/");
    await expect(welcome(page)).toHaveAttribute("data-intro", /wait|drop/);
    await expect(welcome(page)).not.toHaveAttribute("data-intro", /.*/, { timeout: 9000 });   // 3 s of waiting, then 0.81 s for the card and the buttons
    const after = await page.evaluate(() => ({ button: getComputedStyle(document.querySelector("main.ui-welcome .ui-ways > *")!).opacity, title: getComputedStyle(document.querySelector("main.ui-welcome .ui-welcome-title")!).opacity,
      inert: document.querySelector("main.ui-welcome .ui-slip")!.hasAttribute("inert"), thaliReady: document.querySelector(".ui-thali")!.classList.contains("ready"),
      thaliLayer: getComputedStyle(document.querySelector(".ui-thali img")!).opacity }));
    expect(after).toEqual({ button: "1", title: "1", inert: false, thaliReady: false, thaliLayer: "0" });   // the buttons did not wait for the thali
    expect(await seen(page)).toBeNull();
    letGo();
    await expect(page.locator(".ui-thali")).toHaveClass(/\bready\b/);
    await expect.poll(() => page.locator(".ui-thali img").first().evaluate((e) => getComputedStyle(e).opacity)).toBe("1");   // its one 250 ms fade
    await page.reload();
    await expect(welcome(page)).toHaveAttribute("data-intro", "play", { timeout: 8000 });
  });

  test("Given reduce motion is on, when a new phone opens the app, then the welcome shows whole at once and the intro never plays", async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signinSetup(context, page, { intro: true });
    await page.goto("/customer/");
    await expect(google(page)).toBeVisible();
    await expect(welcome(page)).not.toHaveAttribute("data-intro", /.*/);
    expect(await seen(page)).toBe("1");
  });
});
