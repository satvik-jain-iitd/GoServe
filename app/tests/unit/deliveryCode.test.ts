// Story 1941: the customer's door code is read again every 30 s while the order is on the way, until a code comes.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CODE_EVERY_MS, pollCode } from "../../src/lib/deliveryCode";

afterEach(() => vi.useRealTimers());

describe("pollCode (story 1941)", () => {
  it("reads at once, then every 30 s while no code has come", async () => {
    vi.useFakeTimers();
    const read = vi.fn(async () => null as string | null);
    const give = vi.fn();
    pollCode(read, give);
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(CODE_EVERY_MS * 2);
    expect(read).toHaveBeenCalledTimes(3);
    expect(give).not.toHaveBeenCalled();
  });

  it("stops reading once a code has come, and gives that code", async () => {
    vi.useFakeTimers();
    const read = vi.fn(async () => (read.mock.calls.length >= 2 ? "4821" : null));
    const give = vi.fn();
    pollCode(read, give);
    await vi.advanceTimersByTimeAsync(CODE_EVERY_MS * 5);
    expect(give).toHaveBeenCalledWith("4821");
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("stops when told, and a failed read does not stop the next one", async () => {
    vi.useFakeTimers();
    let n = 0;
    const read = vi.fn(async () => { if (++n === 1) throw new Error("offline"); return null; });
    const stop = pollCode(read, vi.fn());
    await vi.advanceTimersByTimeAsync(CODE_EVERY_MS);
    expect(read).toHaveBeenCalledTimes(2);
    stop();
    await vi.advanceTimersByTimeAsync(CODE_EVERY_MS * 3);
    expect(read).toHaveBeenCalledTimes(2);
  });
});
