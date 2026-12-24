// The live list of this session's orders for the kitchen, the rider and the customer tracker (stories #49 and #50).
// While `active` is true it reads the list, listens for changes, and reads again once the subscription is confirmed.
import { useEffect, useState } from "react";
import { mergeOrder, type Order } from "./kitchen";
import { fetchOrders, rereadEvery, watchOrders } from "./live";
import { currentSession, myKitchen, riderScope, scopeFor } from "./session";
import { ensureSession, getClient } from "./supabase";

// `appRole` is set on /kitchen/ and /rider/. Kitchen: a staff user reads the kitchen's orders (S-M5). Rider: the orders assigned to them (A5).
// Everywhere else the session's orders.
export function useLiveOrders(active: boolean, appRole?: "kitchen" | "rider") {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // How long a new order took to reach this screen: server time of the order to this device's clock, for orders that arrived live.
  // The two clocks can differ a little, so a negative result is shown as 0.
  const [lags, setLags] = useState<number[]>([]);

  useEffect(() => {
    if (!active) return;
    let stop = () => {};
    let alive = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const sessionId = await currentSession();
        const client = getClient();
        const kitchen = appRole === "kitchen" ? await myKitchen(client, await ensureSession()) : null;
        if (appRole === "kitchen" && !kitchen) {   // story H3: a kitchen app account that is not staff reads nothing; the screen says so
          if (alive) setLoading(false);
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
        const onWake = () => { if (document.visibilityState === "visible") void reload().catch(() => {}); };   // #230: the phone wakes, the list reads again
        document.addEventListener("visibilitychange", onWake);
        const stopWatch = stop;
        const stopReread = rereadEvery(reload);   // story #967: the safety net, a read every 30 s
        stop = () => { stopWatch(); stopReread(); document.removeEventListener("visibilitychange", onWake); };
        await reload();
      } catch {
        if (alive) setError("Could not load orders. Check your connection and try again.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      stop();
    };
  }, [active, appRole]);

  return { orders, loading, error, lags, setOrders, setError, setLags };
}
