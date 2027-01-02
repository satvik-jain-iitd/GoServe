// CR-0075, CR-0076: opening a payment, and the run around it. The payment company is stood in for here; whether money came is only ever our server's word.
import { describe, expect, it } from "vitest";
import { openGateway, type Created, type Io, type Went } from "../../src/lib/payGateway";
import { NOT_OPENED, PayRun, type PayDeps } from "../../src/lib/payRun";
import type { Way } from "../../src/lib/payWays";

const made: Created = { provider: "razorpay", key: "rzp_test_1", provider_order_id: "order_1", amount_paise: 34500 }, who = { phone: "9876500001", name: "Asha" };
type Call = [file: string, what: string, a?: unknown, b?: unknown];
// what: how their app road ends ("payment.success", "payment.error", "hidden", "silent", "throws"); page: how their page ends
const io = (o: { android?: boolean; shell?: boolean; app?: string; page?: "paid" | "closed"; broken?: string[] } = {}) => {
  const calls: Call[] = []; let hide = () => undefined as void, late = () => undefined as void;
  const made = (file: string) => class { on: Record<string, () => void> = {}; o: any; constructor(opt: object) { this.o = opt; calls.push([file, "new", opt]); (this as any).on = (e: string, f: () => void) => { this.h[e] = f; }; }
    h: Record<string, () => void> = {};
    createPayment(data: object, how: object) { calls.push([file, "createPayment", data, how]); if (o.app === "throws") throw new Error("x"); queueMicrotask(() => (o.app === "hidden" ? hide() : o.app === "silent" ? late() : this.h[o.app ?? "payment.success"]())); }
    open() { calls.push([file, "open"]); queueMicrotask(() => (o.page === "closed" ? this.o.modal.ondismiss() : this.o.handler())); } };
  const it: Io = { android: o.android ?? true, shell: o.shell ?? false, load: async (f) => { calls.push([f, "load"]); if (o.broken?.includes(f)) throw new Error("no network"); return made(f) as never; }, hidden: (f) => { hide = f; return () => undefined; }, wait: (_ms, f) => { late = f; return () => undefined; } };
  return { it, calls, files: () => calls.filter((c) => c[1] === "load").map((c) => c[0]) };
};
const go = (way: Way, o?: Parameters<typeof io>[0]) => { const x = io(o); return openGateway(made, way, who, x.it).then((went) => ({ went, ...x })); };

describe("opening a payment", () => {
  it("a UPI app on an Android phone opens at once, by its own name; any other app is the phone's to offer", async () => {
    for (const [way, app] of [["phonepe", "phonepe"], ["google_pay", "google_pay"], ["paytm", "paytm"], ["upi", "any"]] as const) {
      const r = await go(way, { app: "hidden" });
      expect([r.went, r.files()]).toEqual(["left", ["razorpay.js"]]);
      expect(r.calls.find((c) => c[1] === "createPayment")!.slice(2)).toEqual([{ amount: 34500, currency: "INR", order_id: "order_1", contact: "+919876500001", method: "upi" }, { app }]);
    }
  });
  it("an app that does not open, says no, or whose script does not come: their page with UPI on it, never a dead button", async () => {
    for (const o of [{ app: "silent" }, { app: "payment.error" }, { app: "throws" }, { broken: ["razorpay.js"] }]) {
      const r = await go("phonepe", o);
      expect([r.went, r.files()]).toEqual(["paid", ["razorpay.js", "checkout.js"]]);
    }
  });
  it("on an iPhone or a computer, and for card, wallet and netbanking, their page opens with only that way on it", async () => {
    for (const [way, method, android] of [["phonepe", "upi", false], ["card", "card", true], ["wallet", "wallet", true], ["netbanking", "netbanking", false]] as const) {
      const r = await go(way, { android, page: "closed" }), o = r.calls.find((c) => c[1] === "new")![2] as any;
      expect([r.went, r.files()]).toEqual(["closed", ["checkout.js"]]);
      expect([o.key, o.order_id, o.amount, o.prefill, o.config.display.blocks.way.instruments, o.config.display.preferences, "webview_intent" in o]).toEqual(["rzp_test_1", "order_1", 34500, { contact: "+919876500001", name: "Asha", method }, [{ method }], { show_default_blocks: false }, false]);
    }
  });
  it("in our Play app their page is told that it stands in an app", async () => {
    expect(((await go("card", { shell: true })).calls.find((c) => c[1] === "new")![2] as any).webview_intent).toBe(true);
  });
  it("no payment company (the test project) opens nothing and loads nothing; a missing key or a page that does not load is an error", async () => {
    const x = io();
    expect([await openGateway({ ...made, provider: "fake", key: undefined }, "phonepe", who, x.it), x.calls]).toEqual(["none", []]);
    await expect(openGateway({ ...made, key: undefined }, "card", who, x.it)).rejects.toThrow("no public key");
    await expect(go("card", { broken: ["checkout.js"] })).rejects.toThrow("no network");
  });
});

const run = (o: { create?: object; went?: Went | Error; checks?: (boolean | null)[] } = {}) => {
  const said: string[] = [], waits: number[] = [], marks: (number | null)[] = [], checks = [...(o.checks ?? [])]; let hold: (() => void) | null = null, clock = 1_000_000;
  const d: PayDeps = {
    create: async () => (o.create ?? { ok: true, ...made }) as never, open: async () => { if (o.went instanceof Error) throw o.went; return o.went ?? "left"; },
    check: async () => checks.shift() ?? false, say: (s, e) => void said.push(e ? `${s}: ${e}` : s), paid: () => void said.push("PAID"), wait: async (ms) => { waits.push(ms); clock += ms; if (hold) await new Promise<void>((r) => { hold = r; }); },
    now: () => clock, mark: (t) => void marks.push(t),
  };
  return { r: new PayRun("o1", d), said, waits, marks, now: () => clock };
};
const sum = (w: number[]) => w.reduce((a, b) => a + b, 0);

describe("the run", () => {
  it("the customer leaves for the app: Open the app; back with the money: paid", async () => {
    const x = run({ checks: [false, null, true] });
    await x.r.pay(); expect(x.said).toEqual(["starting", "waiting"]);
    await x.r.back(); expect([x.said, x.waits]).toEqual([["starting", "waiting", "PAID"], [2000, 4000]]);
  });
  it("back without paying: the button stays Open the app, nobody is told it failed", async () => {
    const x = run(); await x.r.pay(); await x.r.back(); expect(x.said).toEqual(["starting", "waiting"]);
  });
  it("their page was closed: one look at the books, then Try again", async () => {
    const no = run({ went: "closed" }), yes = run({ went: "closed", checks: [true] });
    await no.r.pay(); await yes.r.pay(); expect([no.said, yes.said]).toEqual([["starting", "waiting", "failed"], ["starting", "waiting", "PAID"]]);
  });
  it("their page says paid and our server has not heard yet: checking for 2 minutes, then not known, never a failure", async () => {
    const x = run({ went: "paid" }); await x.r.pay(); expect([x.said, sum(x.waits), x.marks]).toEqual([["starting", "checking", "unsure"], 120_000, [1_000_000]]);   // CR-0196, owner 2 Jan 2027
  });
  it("the money is heard of inside the 2 minutes: paid, and the mark goes", async () => {
    const x = run({ went: "paid", checks: [false, null, true] }); await x.r.pay(); expect([x.said, x.marks]).toEqual([["starting", "checking", "PAID"], [1_000_000, null]]);
  });
  it("the app was closed and opened again: checking goes on for what is left of the 2 minutes", async () => {
    const x = run(); await x.r.resume(x.now() - 100_000); expect([x.said, sum(x.waits)]).toEqual([["checking", "unsure"], 20_000]);
    const late = run(); await late.r.resume(late.now() - 500_000); expect([late.said, late.waits]).toEqual([["unsure"], []]);
  });
  it("after not known, Try again that is closed stays not known: nothing is said about the money", async () => {
    const x = run({ went: "closed" }); await x.r.pay("unsure"); expect(x.said).toEqual(["starting", "waiting", "unsure"]);
  });
  it("nothing could be opened, the server refused, or it was paid already", async () => {
    const shut = run({ went: new Error("x") }), no = run({ create: { ok: false, error: "network", message: "Could not start the payment. Try again." } }), done = run({ create: { ok: false, error: "already_paid", message: "x" } });
    await shut.r.pay(); await no.r.pay("failed"); await done.r.pay();
    expect([shut.said, no.said, done.said]).toEqual([["starting", `failed: ${NOT_OPENED}`], ["starting", "failed: Could not start the payment. Try again."], ["starting", "PAID"]]);
  });
  it("another order or another way was taken in the meantime: the old run says nothing more", async () => {
    const x = run({ went: "closed" }), p = x.r.pay(); x.r.stop(); await p; expect(x.said).toEqual(["starting"]);
  });
});
