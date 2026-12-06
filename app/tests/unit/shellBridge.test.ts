// Epic 1986, W4 (ADR-029): the page asks the Play app small questions through the one port the app posts to our origin.
import { describe, expect, it, vi } from "vitest";
import { inAppAgent, makeBridge } from "../../src/lib/shellBridge";

type Msg = { data: unknown; ports?: unknown[] };

function fakeWindow() {
  let hear: ((e: Msg) => void) | null = null;
  return {
    win: { addEventListener: (_t: string, fn: (e: Msg) => void) => { hear = fn; } },
    send: (e: Msg) => hear?.(e),
  };
}

function fakePort(answers: Record<string, string>) {
  const port: { onmessage: ((e: { data: unknown }) => void) | null; postMessage: (m: string) => void; sent: string[] } = {
    onmessage: null,
    sent: [],
    postMessage(m: string) {
      port.sent.push(m);
      const [id, call] = m.split("|");
      if (call in answers) queueMicrotask(() => port.onmessage?.({ data: `${id}|${answers[call]}` }));
    },
  };
  return port;
}

describe("shell bridge (story 1986, W4)", () => {
  it("Given the app posted its port, when the page asks for the alerts state, then it gets the app's answer", async () => {
    const w = fakeWindow();
    const ask = makeBridge(w.win);
    w.send({ data: "goserve-bridge", ports: [fakePort({ alertsState: "granted" })] });
    await expect(ask("alertsState")).resolves.toBe("granted");
  });

  it("Given the page asks before the port arrives, when the port comes, then the question is still answered", async () => {
    const w = fakeWindow();
    const ask = makeBridge(w.win);
    const answer = ask("fcmToken", 1000);
    w.send({ data: "goserve-bridge", ports: [fakePort({ fcmToken: "tok-1" })] });
    await expect(answer).resolves.toBe("tok-1");
  });

  it("Given a browser with no app around the page, when the page asks, then it gets null after the wait", async () => {
    const ask = makeBridge(fakeWindow().win);
    await expect(ask("alertsState", 20)).resolves.toBeNull();
  });

  it("Given a message that is not the app's hello, when it arrives, then no port is taken from it", async () => {
    const w = fakeWindow();
    const ask = makeBridge(w.win);
    const port = fakePort({ alertsState: "granted" });
    w.send({ data: "something-else", ports: [port] });
    await expect(ask("alertsState", 20)).resolves.toBeNull();
    expect(port.sent).toEqual([]);
  });

  it("Given two questions at once, when the answers come, then each goes to its own question", async () => {
    const w = fakeWindow();
    const ask = makeBridge(w.win);
    w.send({ data: "goserve-bridge", ports: [fakePort({ alertsState: "prompt", locationState: "granted" })] });
    await expect(Promise.all([ask("alertsState"), ask("locationState")])).resolves.toEqual(["prompt", "granted"]);
  });

  it("Given the Play app on a slow network, when the port comes 5 s after the ask, then the ask still gets the app's answer", async () => {
    vi.useFakeTimers();
    try {
      const w = fakeWindow();
      const ask = makeBridge(w.win, true);
      const answer = ask("locationState");
      await vi.advanceTimersByTimeAsync(5000);
      w.send({ data: "goserve-bridge", ports: [fakePort({ locationState: "granted" })] });
      await vi.advanceTimersByTimeAsync(10);
      await expect(answer).resolves.toBe("granted");
    } finally {
      vi.useRealTimers();
    }
  });

  it("Given the user agent, when it carries the app's mark, then the page knows it is in the Play app", () => {
    expect(inAppAgent("Mozilla/5.0 (Linux; Android 14) Chrome/113 Mobile Safari/537.36 GoServeApp/1.0.9")).toBe(true);
    expect(inAppAgent("Mozilla/5.0 (Linux; Android 14) Chrome/113 Mobile Safari/537.36")).toBe(false);
  });
});
