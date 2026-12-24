// Story #484: the phone leaves lines in order_trace, so "what happened to order X" is read from logs, never guessed. What an alert did (sent, heard, tapped) stands in notice_sends since 24 Dec 2026.
import { describe, expect, it, vi } from "vitest";
import { trace } from "../../src/lib/trace";

describe("trace (the app)", () => {
  it("calls trace_app with the order, event, result and text", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    await trace({ rpc }, "o1", "delivered_answer", "yes", "after 2 min");
    expect(rpc).toHaveBeenCalledWith("trace_app", { p_order: "o1", p_event: "delivered_answer", p_result: "yes", p_text: "after 2 min" });
  });
  it("never throws and never waits for the network to matter: a failed call is swallowed", async () => {
    await expect(trace({ rpc: vi.fn().mockRejectedValue(new Error("offline")) }, null, "app_open")).resolves.toBeUndefined();
    await expect(trace({ rpc: vi.fn().mockResolvedValue({ error: { message: "boom" } }) }, null, "app_open")).resolves.toBeUndefined();
  });
  it("an event with no order sends null", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    await trace({ rpc }, null, "app_open");
    expect(rpc.mock.calls[0][1]).toEqual({ p_order: null, p_event: "app_open", p_result: null, p_text: null });
  });
});
