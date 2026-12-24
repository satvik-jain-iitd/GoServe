// A browser that blocks a site's storage throws at the first touch of window.localStorage, and the whole app stayed blank. Then a store in memory stands in: the app works for as long as
// the page is open and remembers nothing after it. Imported first of all, before anything reads a saved value.
export function memoryStore(): Storage {
  const m = new Map<string, string>();
  return { get length() { return m.size; }, clear: () => m.clear(), getItem: (k) => m.get(String(k)) ?? null, key: (i) => [...m.keys()][i] ?? null, removeItem: (k) => void m.delete(String(k)), setItem: (k, v) => void m.set(String(k), String(v)) };
}
export function guardStorage(w: Window = window): void {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    try { if (w[name]) continue; } catch { /* blocked */ }
    try { Object.defineProperty(w, name, { configurable: true, value: memoryStore() }); } catch { /* a browser that lets us change nothing */ }
  }
}
if (typeof window !== "undefined") guardStorage();
