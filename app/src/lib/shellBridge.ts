// Epic 1986, W4 (ADR-029): the Play app posts one message port to our own origin after each page load ("goserve-bridge").
// The page sends "id|call" on it and gets "id|value" back. In a browser no port ever comes, so every question answers null.
type Port = { onmessage: ((e: { data: unknown }) => void) | null; postMessage: (m: string) => void };
type Win = { addEventListener: (type: "message", fn: (e: { data: unknown; ports?: readonly unknown[] }) => void) => void };

export function makeBridge(win: Win) {
  let port: Port | null = null;
  let next = 0;
  const waiting = new Map<string, (v: string) => void>();
  const queued: string[] = [];

  win.addEventListener("message", (e) => {
    if (e.data !== "goserve-bridge" || !e.ports?.[0]) return;
    port = e.ports[0] as Port;
    port.onmessage = (m) => {
      const s = String(m.data);
      const bar = s.indexOf("|");
      waiting.get(s.slice(0, bar))?.(s.slice(bar + 1));
    };
    queued.splice(0).forEach((q) => port!.postMessage(q));
  });

  return (call: string, ms = 1500): Promise<string | null> =>
    new Promise((done) => {
      const id = String(++next);
      const end = (v: string | null) => { waiting.delete(id); clearTimeout(timer); done(v); };
      const timer = setTimeout(() => end(null), ms);
      waiting.set(id, end);
      if (port) port.postMessage(`${id}|${call}`);
      else queued.push(`${id}|${call}`);
    });
}

let shared: ReturnType<typeof makeBridge> | null = null;

/** Called once at boot (main.tsx), before the app posts its port at the end of the page load, so the port is never missed. */
export function listenShell() {
  shared ??= makeBridge(window);
}

export function askShell(call: string, ms?: number): Promise<string | null> {
  listenShell();
  return shared!(call, ms);
}
