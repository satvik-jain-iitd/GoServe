// CR-0075, CR-0076: paying for an order that stands. One run at a time: make the payment, open the app or the page, then ask our server whether the money is there. The live order says "paid";
// this only says what the customer can do now. ready: Pay now. starting: the button works. checking (CR-0196): their page said paid, we ask; both buttons sleep so nobody pays twice. waiting: Open the app. failed: Try again, nothing was charged.
import type { Created, Went } from "./payGateway";
import type { PayResult } from "./payments";

export type PayState = "ready" | "starting" | "checking" | "waiting" | "failed";
export type PayDeps = {
  create: (order: string) => Promise<PayResult<Created>>; open: (made: Created) => Promise<Went>; check: (order: string) => Promise<boolean | null>;   // check: null when our server did not answer
  say: (state: PayState, error: string | null) => void; paid: () => void; wait: (ms: number) => Promise<void>;
};
export const NOT_OPENED = "Could not open the payment. Try again.";
const ASK_MS = [0, 2_000, 4_000, 8_000];   // the bank's word can come a few seconds after the customer does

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
    this.d.say(went === "paid" ? "checking" : "waiting", null);
    // ponytail: how long "checking" may last is the owner's open question, so no timeout words. The live order says "paid" when the server knows; opening the app again gives Pay now.
    if (!(await this.asked(me, went === "paid" ? ASK_MS : [0])) && went !== "paid" && on()) this.d.say("failed", null);
  }
  /** The page is in front again. Not paid is not yet a no: the customer may have come back only to look, so the button stays Open the app. */
  async back(): Promise<void> { await this.asked(this.run, ASK_MS); }
  private async asked(me: number, when: number[]): Promise<boolean> {
    for (const ms of when) {
      if (ms) await this.d.wait(ms);
      if (me !== this.run) return true;
      if (await this.d.check(this.order)) { if (me === this.run) this.d.paid(); return true; }
    }
    return me !== this.run;
  }
}
