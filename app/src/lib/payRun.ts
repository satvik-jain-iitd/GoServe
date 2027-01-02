// CR-0075, CR-0076: paying for an order that stands. One run at a time: make the payment, open the app or the page, then ask our server whether the money is there. The live order says "paid";
// this only says what the customer can do now. ready: Pay now. starting: the button works. checking (CR-0196): their page said paid, we ask; both buttons sleep so nobody pays twice. unsure: 2 minutes and no answer (owner, 2 Jan 2027); the buttons wake and no word says whether money left. waiting: Open the app. failed: Try again, nothing was charged.
import type { Created, Went } from "./payGateway";
import type { PayResult } from "./payments";

export type PayState = "ready" | "starting" | "checking" | "waiting" | "failed" | "unsure";
export type PayDeps = {
  create: (order: string) => Promise<PayResult<Created>>; open: (made: Created) => Promise<Went>; check: (order: string) => Promise<boolean | null>;   // check: null when our server did not answer
  say: (state: PayState, error: string | null) => void; paid: () => void; wait: (ms: number) => Promise<void>;
  now: () => number; mark: (since: number | null) => void;   // when checking began, kept on the phone: an app that is closed and opened goes on from there
};
export const NOT_OPENED = "Could not open the payment. Try again.";
const ASK_MS = [0, 2_000, 4_000, 8_000];   // the bank's word can come a few seconds after the customer does
const CHECK_MS = 120_000;

export class PayRun {
  private run = 0;
  constructor(readonly order: string, private d: PayDeps) {}
  stop(): void { this.run++; }
  async pay(before: PayState = "ready"): Promise<void> {
    const me = ++this.run, on = () => me === this.run;
    this.d.say("starting", null);
    const made = await this.d.create(this.order);
    if (!on()) return;
    if (!made.ok) return made.error === "already_paid" ? this.d.paid() : this.d.say(before === "starting" || before === "waiting" ? "ready" : before, made.message);
    let went: Went;
    try { went = await this.d.open(made); } catch { if (on()) this.d.say("failed", NOT_OPENED); return; }
    if (!on()) return;
    if (went === "left" || went === "none") return this.d.say("waiting", null);   // the page hears when the customer is back: back()
    if (went === "paid") { const since = this.d.now(); this.d.mark(since); return this.checking(me, since); }
    this.d.say("waiting", null);
    if (!(await this.asked(me, [0])) && on()) this.d.say(before === "unsure" ? "unsure" : "failed", null);
  }
  /** The app was opened again with a check that began at `since`. */
  async resume(since: number): Promise<void> { await this.checking(++this.run, since); }
  private async checking(me: number, since: number): Promise<void> {
    const left = () => since + CHECK_MS - this.d.now();
    if (left() > 0) this.d.say("checking", null);
    for (let i = 0; ; i++) {
      if (i && left() > 0) await this.d.wait(Math.min(ASK_MS[i] ?? 10_000, left()));
      if (me !== this.run) return;
      if (await this.asked(me, [0])) return;
      if (left() <= 0) return this.d.say("unsure", null);
    }
  }
  /** The page is in front again. Not paid is not yet a no: the customer may have come back only to look, so the button stays Open the app. */
  async back(): Promise<void> { await this.asked(this.run, ASK_MS); }
  private async asked(me: number, when: number[]): Promise<boolean> {
    for (const ms of when) {
      if (ms) await this.d.wait(ms);
      if (me !== this.run) return true;
      if (await this.d.check(this.order)) { if (me === this.run) { this.d.mark(null); this.d.paid(); } return true; }
    }
    return me !== this.run;
  }
}
