// Epic 1986, W4 (ADR-029): the Play app posts one message port to our own origin after each page load ("goserve-bridge").
// The page sends "id|call" on it and gets "id|value" back. In a browser no port ever comes, so every question answers null.
type Port = { onmessage: ((e: { data: unknown }) => void) | null; postMessage: (m: string) => void };
type Win = { addEventListener: (type: "message", fn: (e: { data: unknown; ports?: readonly unknown[] }) => void) => void };

/** The Play app adds "GoServeApp/<version>" to the WebView's user agent. */
export function inAppAgent(ua: string): boolean {
  return /\bGoServeApp\//.test(ua);
}

// In the app the port comes only when the whole page has loaded (onPageFinished), which on a slow network can take long; an ask waits up to
// PORT_MS for it and only then starts its own clock. ponytail: a fixed cap, so a page whose load never finishes still answers in the end.
const PORT_MS = 30_000;

export function makeBridge(win: Win, inApp = false) {
  let port: Port | null = null;
  let next = 0;
  const waiting = new Map<string, (v: string) => void>();
  const queued: (() => void)[] = [];

  win.addEventListener("message", (e) => {
    if (e.data !== "goserve-bridge" || !e.ports?.[0]) return;
    port = e.ports[0] as Port;
    port.onmessage = (m) => {
      const s = String(m.data);
      const bar = s.indexOf("|");
      waiting.get(s.slice(0, bar))?.(s.slice(bar + 1));
    };
    queued.splice(0).forEach((send) => send());
  });

  return (call: string, ms = 1500): Promise<string | null> =>
    new Promise((done) => {
      const id = String(++next);
      let timer: ReturnType<typeof setTimeout>;
      const end = (v: string | null) => { waiting.delete(id); clearTimeout(timer); done(v); };
      const send = () => {
        clearTimeout(timer);
        timer = setTimeout(() => end(null), ms);   // the clock for the answer starts once the port is there
        port!.postMessage(`${id}|${call}`);
      };
      waiting.set(id, end);
      if (port) send();
      else {
        timer = setTimeout(() => end(null), inApp ? PORT_MS : ms);
        queued.push(() => waiting.has(id) && send());
      }
    });
}

let shared: ReturnType<typeof makeBridge> | null = null;

/** Called once at boot (main.tsx), before the app posts its port at the end of the page load, so the port is never missed. */
export function listenShell() {
  shared ??= makeBridge(window, inAppAgent(navigator.userAgent));
}

export function askShell(call: string, ms?: number): Promise<string | null> {
  listenShell();
  return shared!(call, ms);
}
