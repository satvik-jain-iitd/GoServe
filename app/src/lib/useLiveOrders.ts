// The live list of this session's orders for the kitchen, the rider and the customer tracker (stories #49 and #50).
// While `active` is true it reads the list, listens for changes, and reads again once the subscription is confirmed.
import { useEffect, useRef, useState } from "react";
import { mergeOrder, type Order } from "./kitchen";
import { fetchOrders, rereadEvery, watchOrders } from "./live";
import { currentSession, myKitchen, riderScope, scopeFor } from "./session";
import { onWorkerWord } from "./phone";
import { ensureSession, getClient } from "./supabase";

// `appRole` is set on /kitchen/ and /rider/. Kitchen: a staff user reads the kitchen's orders (S-M5). Rider: the orders assigned to them (A5).
// Everywhere else the session's orders.
const TRY_AGAIN_MS = [2_000, 5_000, 10_000, 30_000];   // 24 Dec: a login or a first read that failed used to end the list until the page was opened again; the kitchen then heard nothing
export function useLiveOrders(active: boolean, appRole?: "kitchen" | "rider") {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // How long a new order took to reach this screen: server time of the order to this device's clock, for orders that arrived live.
  // The two clocks can differ a little, so a negative result is shown as 0.
  const [lags, setLags] = useState<number[]>([]);
  const read = useRef<() => void>(() => {});   // reads the list now: something of ours has just heard that an order changed

  useEffect(() => {
    if (!active) return;
    let stop = () => {};
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = (n: number) => { if (alive) timer = setTimeout(() => void start(n + 1), TRY_AGAIN_MS[Math.min(n, TRY_AGAIN_MS.length - 1)]); };
    const start = async (n: number) => {
      stop();
      stop = () => {};
      if (n === 0) { setLoading(true); setError(null); }
      try {
        const sessionId = await currentSession();
        const client = getClient();
        const kitchen = appRole === "kitchen" ? await myKitchen(client, await ensureSession()) : null;
        if (appRole === "kitchen" && !kitchen) {   // story H3: a kitchen app account that is not staff reads nothing; the screen says so
          if (alive) setLoading(false);
          later(n);   // #1225: a new cook's invite is claimed by the gate after this read; look again
          return;
        }
        const scope = appRole === "rider" ? riderScope(await ensureSession()) : scopeFor(kitchen, sessionId);
        if (!alive) return;   // the screen went off while the login was read: listening now would leave a line open that nobody closes, and the next screen could not listen at all
        const known = new Set<string>();
        const reload = async () => {
          const rows = await fetchOrders(client, scope);
          if (alive) setOrders((cur) => rows.reduce(mergeOrder, cur));
        };
        stop = watchOrders(client, scope, (o, event) => {
          if (!alive) return;
          if (event === "INSERT") setLags((cur) => [...cur, Math.max(0, Date.now() - Date.parse(o.created_at))]);
          setOrders((cur) => mergeOrder(cur, o));
          if (appRole === "rider" && o.address === undefined && !known.has(o.id)) { known.add(o.id); void reload().catch(() => { known.delete(o.id); }); }   // a new job: the person comes with the read, not with the live line
        }, () => void reload().catch(() => {}), (id) => {
          if (!alive) return;
          setOrders((cur) => cur.filter((o) => o.id !== id));
          setLags([]);   // after a reset the old timings no longer describe this demo
        }, () => void reload().catch(() => {}));   // story #967: the channel broke, read at once
        read.current = () => void reload().catch(() => {});
        const onWake = () => { if (document.visibilityState === "visible") void reload().catch(() => {}); };   // #230: the phone wakes, the list reads again
        document.addEventListener("visibilitychange", onWake);
        const stopWatch = stop;
        const stopReread = rereadEvery(reload);   // story #967: the safety net, a read every 30 s
        const stopWord = onWorkerWord(() => void reload().catch(() => {}), () => {});   // an alert came: this list reads at once
        stop = () => { stopWatch(); stopReread(); stopWord(); document.removeEventListener("visibilitychange", onWake); };
        await reload();
        if (alive) setError(null);
      } catch {
        if (alive) setError("Could not load orders. Check your connection and try again.");
        later(n);
      } finally {
        if (alive) setLoading(false);
      }
    };
    void start(0);
    return () => {
      alive = false;
      clearTimeout(timer);
      stop();
    };
  }, [active, appRole]);

  return { orders, loading, error, lags, setOrders, setError, setLags, again: () => read.current() };
}
