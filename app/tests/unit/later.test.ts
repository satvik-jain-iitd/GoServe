// CR-0147, part 7: when the bill offers a later half hour, and what it says.
import { describe, expect, it, vi } from "vitest";
import { keepAnswer, keepOffer, kitchenLater, laterOf, myLater, readOffer, type Offer } from "../../src/lib/later";

const NOW = "2026-10-27T07:35:00.000Z";   // 1:05 pm in India
const OFFER = (o: Partial<Offer> = {}): Offer => ({ now: NOW, state: "slow", waiting: 5, riders: 2, hours: { open: true, active: true, opensAt: "08:00:00", closesAt: "23:00:00" }, booked: {}, nowMin: 45, ...o });
describe("a later half hour on the bill", () => {
  it("a busy kitchen offers the first half hour that starts 45 minutes from now or later", () => {
    expect(laterOf(OFFER(), "k")).toMatchObject({ from: "2026-10-27T08:30:00.000Z", now: "Now, 45 min", later: "In about 1 hour" });   // 2:00 pm, 55 minutes away
    expect(laterOf(OFFER({ now: "2026-10-27T07:45:00.000Z" }), "k")).toMatchObject({ from: "2026-10-27T08:30:00.000Z", later: "In about 45 min" });
    expect(laterOf(OFFER({ nowMin: 60 }), "k")?.now).toBe("Now, 60 min");
  });
  it("a calm kitchen, or one we know nothing of, offers none", () => {
    expect([laterOf(OFFER({ state: "open" }), "k"), laterOf(OFFER({ state: null }), "k"), laterOf(OFFER({ state: "weird" as never }), "k")]).toEqual([null, null, null]);
  });
  it("a full kitchen still offers a later time", () => { expect(laterOf(OFFER({ state: "closed" }), "k")?.from).toBe("2026-10-27T08:30:00.000Z"); });
  it("a half hour with 8 orders is full: the next one is offered; when all are full, none", () => {
    expect(laterOf(OFFER({ booked: { "2026-10-27T08:30:00Z": 8 } }), "k")).toMatchObject({ from: "2026-10-27T09:00:00.000Z", later: "In about 90 min" });
    expect(laterOf(OFFER({ booked: { "2026-10-27T08:30:00Z": 7 } }), "k")?.from).toBe("2026-10-27T08:30:00.000Z");
    expect(laterOf(OFFER({ booked: { "2026-10-27T08:30:00Z": 8, "2026-10-27T09:00:00Z": 9 } }), "k")).toBeNull();
  });
  it("no half hour after closing, and none in a closed kitchen", () => {
    expect(laterOf(OFFER({ hours: { open: true, active: true, opensAt: "08:00:00", closesAt: "14:15:00" } }), "k")).toBeNull();   // 2:00 to 2:30 does not end inside the hours
    expect(laterOf(OFFER({ hours: { open: false, active: true, opensAt: null, closesAt: null } }), "k")).toBeNull();
  });
  it("what was offered and what was answered is kept without a person in it, and holds up nothing", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: null })), l = laterOf(OFFER(), "k")!.line!;
    keepOffer({ rpc } as never, l); keepAnswer({ rpc } as never, l, "o-1", true); keepAnswer({ rpc: async () => { throw new Error("down"); } } as never, l, "o-1", false);
    const sent = rpc.mock.calls as unknown as [string, { p_line?: Record<string, unknown> }][];
    expect(sent[0][0]).toBe("save_nudge_line_v1"); expect(sent[0][1].p_line).toMatchObject({ id: `nudge:k:${NOW}`, kind: "nudge", at: NOW, kitchen_id: "k", rule_version: "nudge@1", chose: { show: true, shown: true } });
    expect(Object.keys(sent[0][1].p_line!.seen as object).sort()).toEqual(["cartForNow", "kitchenId", "now", "rush", "shownToday", "slots"]);
    expect(sent[1]).toEqual(["answer_nudge_line_v1", { p_id: `nudge:k:${NOW}`, p_answer: "took_later", p_order: "o-1" }]);
  });
  it("without the server's answer nothing shows", async () => {
    const no = { rpc: async () => ({ data: null, error: { message: "no such function" } }) } as never;
    expect([await readOffer(no, "k"), await myLater(no, "o"), await kitchenLater(no, "k")]).toEqual([null, null, {}]);
    expect(await kitchenLater({ rpc: async () => ({ data: [{ id: "o1", for: "2026-10-27T08:30:00Z", start: "2026-10-27T08:00:00Z" }], error: null }) } as never, "k")).toEqual({ o1: { time: "For 2:00 pm", note: "Start at 1:30 pm. The rider comes then." } });
  });
});
