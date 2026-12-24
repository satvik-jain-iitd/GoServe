// CR-0076 (24 Dec 2026): the payment company's side of the page (Razorpay). It only opens the payment. Whether money came is never read from here: the server asks the company's own books
// (payments.ts, checkPaid) and hears its signed message. Written from Razorpay's documents; not yet run with real keys (it stands in the list of what only the founder's account can prove).
// - A UPI app on an Android phone: their razorpay.js opens the chosen app at once, with no second tap ("any" lets the phone offer its apps).
// - Everything else, and a UPI app that would not open: their own page over ours (checkout.js), with only the chosen way on it. An iPhone and a computer take this road for UPI too.
import { isApp, WAY, type Way } from "./payWays";
import { inAppAgent } from "./shellBridge";

export type Created = { provider: string; key?: string; provider_order_id: string; amount_paise: number };
export type Payer = { phone: string; name: string };
export type Went = "left" | "paid" | "closed" | "none";   // left: the customer is in the UPI app. paid, closed: what the company's page says. none: no payment company here (the test project)

type Answer = (r?: unknown) => void;
type Razorpay = { open: () => void; on: (event: string, f: Answer) => void; createPayment: (data: object, how: object) => unknown };
type Make = new (options: object) => Razorpay;
const HOST = "https://checkout.razorpay.com/v1/";
const LOAD_MS = 10_000, OPEN_MS = 6_000;
const APP: Partial<Record<Way, string>> = { phonepe: "phonepe", google_pay: "google_pay", paytm: "paytm", upi: "any" };

export type Io = { load: (file: string) => Promise<Make>; android: boolean; shell: boolean; hidden: (f: () => void) => () => void; wait: (ms: number, f: () => void) => () => void };
const loads = new Map<string, Promise<Make>>();
/** Their script, once. The two files give the same name to different things, so what each one left is taken at once. */
function load(file: string): Promise<Make> {
  const had = loads.get(file);
  if (had) return had;
  const p = new Promise<Make>((done, fail) => {
    const s = document.createElement("script"), no = () => { clearTimeout(t); s.remove(); loads.delete(file); fail(new Error("the payment page did not load")); }, t = setTimeout(no, LOAD_MS);
    s.src = HOST + file; s.async = true; s.onerror = no;
    s.onload = () => { clearTimeout(t); const make = (window as unknown as { Razorpay?: Make }).Razorpay; if (make) done(make); else no(); };
    document.head.append(s);
  });
  loads.set(file, p);
  return p;
}
export const browser = (agent = navigator.userAgent): Io => ({
  load, android: /Android/i.test(agent), shell: inAppAgent(agent),
  hidden: (f) => { const on = () => { if (document.visibilityState === "hidden") f(); }; document.addEventListener("visibilitychange", on); return () => document.removeEventListener("visibilitychange", on); },
  wait: (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t); },
});
const fileFor = (way: Way, io: Io): string => (isApp(way) && io.android ? "razorpay.js" : "checkout.js");
/** The chosen way is known before the order is placed, so their script is fetched then and the app opens faster. A failure says nothing here: it is met when it matters. */
export const readyGateway = (way: Way, io: Io = browser()): void => void io.load(fileFor(way, io)).catch(() => undefined);

function app(R: Make, made: Created, way: Way, who: Payer, io: Io): Promise<Went | null> {   // null: the app did not open
  return new Promise((done) => {
    const stop: (() => void)[] = [], end = (w: Went | null) => { stop.splice(0).forEach((f) => f()); done(w); };
    stop.push(io.hidden(() => end("left")), io.wait(OPEN_MS, () => end(null)));
    try {
      const r = new R({ key: made.key });
      r.on("payment.success", () => end("paid"));
      r.on("payment.error", () => end(null));
      r.createPayment({ amount: made.amount_paise, currency: "INR", order_id: made.provider_order_id, contact: `+91${who.phone}`, method: "upi" }, { app: APP[way] });
    } catch { end(null); }
  });
}
function page(R: Make, made: Created, way: Way, who: Payer, io: Io): Promise<Went> {
  const method = isApp(way) ? "upi" : way;
  return new Promise((done) => {
    new R({
      key: made.key, order_id: made.provider_order_id, amount: made.amount_paise, currency: "INR", name: "GoServe", description: "Your order",
      prefill: { contact: `+91${who.phone}`, name: who.name, method }, theme: { color: "#45654E" }, retry: { enabled: false }, ...(io.shell ? { webview_intent: true } : {}),
      config: { display: { blocks: { way: { name: isApp(way) ? "UPI" : WAY[way].row, instruments: [{ method }] } }, sequence: ["block.way"], preferences: { show_default_blocks: false } } },
      handler: () => done("paid"), modal: { ondismiss: () => done("closed"), backdropclose: false },
    }).open();
  });
}
/** Opens the payment. It throws when nothing could be opened; the order page then says so and offers Try again. */
export async function openGateway(made: Created, way: Way, who: Payer, io: Io = browser()): Promise<Went> {
  if (made.provider !== "razorpay") return "none";
  if (!made.key) throw new Error("no public key");
  if (fileFor(way, io) === "razorpay.js") {
    const went = await io.load("razorpay.js").then((R) => app(R, made, way, who, io), () => null);
    if (went) return went;
  }
  return page(await io.load("checkout.js"), made, way, who, io);
}
