// A request that hangs is worse than one that fails: the screen waits for ever, and Try again waits for the same request. AbortSignal.timeout needs Chrome 103, so the timer is our own.
export function abortIn(ms: number): AbortSignal {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), ms);
  return stop.signal;
}
const READ_MS = 10_000, WRITE_MS = 20_000;
/** fetch with an end: 10 seconds for a read or a login, 20 for the rest. Never for a file on its way up. Placing an order does not come through here (lib/ordersV2). */
export const endingFetch = (go: typeof fetch = fetch.bind(globalThis)): typeof fetch => (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url, method = (init?.method ?? "GET").toUpperCase();
  if (/\/storage\/v1\//.test(url)) return go(input, init);
  const stop = new AbortController(), from = init?.signal;
  if (from?.aborted) stop.abort(); else from?.addEventListener("abort", () => stop.abort(), { once: true });
  const t = setTimeout(() => stop.abort(), method === "GET" || method === "HEAD" || /\/auth\/v1\//.test(url) ? READ_MS : WRITE_MS);
  return go(input, { ...init, signal: stop.signal }).finally(() => clearTimeout(t));
};
