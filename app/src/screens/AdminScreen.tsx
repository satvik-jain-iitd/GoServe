// The founder's app on the Ink v3 boards A1 to A4 and A8 (story H12, #195; story A2): the gate, Orders, City (the kitchen, staff and menu tools until the A5 to A7 layer), Numbers, Simulator (H7, #190).
import { useCallback, useEffect, useRef, useState } from "react";
import { cityCount, claimInvites, HAS_PASSWORD, isAdmin, listInvites, listKitchens, listPeople, listRiders, type Invite, type KitchenRow, type Person, type RiderListRow } from "../lib/admin";
import { ensureSession, getClient, signOutHere } from "../lib/supabase";
import { AdminCity } from "./AdminCity";
import { AdminNumbers } from "./AdminNumbers";
import { AdminOrders } from "./AdminOrders";
import { AdminSettings, SettingsInner, settingsTitle, type SettingsView } from "./AdminSettings";
import { useBackCloses, reloadPage } from "../lib/back";
import { useAlertLink, useAlerts } from "../lib/useAlerts";
import { SignIn } from "./SignIn";
import { StaffLanding, Tabs } from "../ui";

type Tab = "orders" | "city" | "numbers" | "settings";
const BACK = <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>;
type CityView = { kind: "list" } | { kind: "kitchen"; id: string } | { kind: "add" } | { kind: "adddish"; id: string } | { kind: "addperson" };

export function AdminScreen() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [hasPassword, setHasPassword] = useState(false);   // epic 1953: the claim was refused because the account has a password
  const [anonymous, setAnonymous] = useState(true);
  const [tab, setTab] = useState<Tab>("orders");
  const [cityView, setCityView] = useState<CityView>({ kind: "list" });
  const [riders, setRiders] = useState<RiderListRow[] | null>([]);   // null: the riders could not be read
  const [setView, setSetView] = useState<SettingsView | null>(null);
  useBackCloses(setView !== null, () => setSetView(null));   // the phone's Back returns to the Settings list
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const [count, setCount] = useState({ live: 0, total: 0 });
  const onCount = useCallback((live: number, total: number) => setCount({ live, total }), []);
  const [kitchens, setKitchens] = useState<KitchenRow[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<{ first: string; email: string | null } | null>(null);   // story #957: who is signed in, for the You section

  const load = useCallback(async () => {
    try {
      await ensureSession();
      const c = getClient();
      try {
        const { data } = await c.auth.getUser();
        setAnonymous(data.user?.is_anonymous !== false);
        const full = String(data.user?.user_metadata?.full_name ?? data.user?.user_metadata?.name ?? "").trim();
        const email = data.user?.email ?? null;
        setMe({ first: (full.split(/\s+/)[0] || (email ?? "").split("@")[0] || "you"), email });
      } catch { /* unknown: treat as not signed in */ }
      setHasPassword((await claimInvites(c)) === -1);   // story #968: an admin invite waiting for this email is claimed before the check
      const ok = await isAdmin(c);
      setAllowed(ok);
      if (!ok) return;
      setKitchens(await listKitchens(c));
      setPeople(await listPeople(c));
      setInvites(await listInvites(c).catch(() => []));   // story 875: a failed read must not hide the city
      setRiders(await listRiders(c).catch(() => null));   // unreadable stays visible as unreadable, not as "all offline"
    } catch {
      setError("Could not load. Check your connection and try again.");
      setAllowed((a) => a ?? false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  // What needs you rings on this phone too. The phone's question comes with the first tap after the sign in, once.
  const { state: alerts, turnOn } = useAlerts("admin", allowed === true);
  const askAlerts = useRef(turnOn);
  askAlerts.current = turnOn;
  useEffect(() => {
    if (!allowed || alerts !== "ask") return;
    const once = () => void askAlerts.current();
    window.addEventListener("click", once, { once: true });
    return () => window.removeEventListener("click", once);
  }, [allowed, alerts]);
  useAlertLink(allowed ? "admin" : undefined, (l) => { if (l.order) { setTab("orders"); setOpenOrder(l.order); } });

  if (allowed === null) return <><header className="ui-head"><h1>Orders</h1></header><div className="ui-pad"><p className="ui-meta">Loading…</p></div></>;
  if (!allowed) return (   // A1 when there is no Google sign-in yet, A2 when the account is not on the admin list
    <StaffLanding kicker="Admin · the city in one hand" app="Admin" right={anonymous ? "Google" : "Signed in"} label={anonymous ? "Sign in" : "Not an admin"} error={error}>
          {anonymous ? (
            <>
              <h2 className="ui-slip-title">Sign in to run the city</h2>
              <SignIn mode="signin" big filled />
            </>
          ) : (
            <>
              <h2 className="ui-slip-title">Not an admin account</h2>
              <p role="status">{hasPassword ? HAS_PASSWORD : <>This Google account is not on the admin list. Sign in with the admin account, or ask an admin to add this one.</>}</p>
              <button type="button" className="ui-btn big" onClick={async () => { try { await signOutHere(); } catch { /* offline */ } reloadPage(); }}>Sign out</button>
            </>
          )}
    </StaffLanding>
  );

  const head = tab === "orders" ? { h: "Orders", meta: `Today · ${count.total}` } : tab === "city" ? { h: "City", meta: ((n) => (n ? `${n} ${n === 1 ? "city" : "cities"}` : ""))(cityCount(kitchens)) } : tab === "settings" ? { h: "Settings", meta: "" } : { h: "Numbers", meta: `Today · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` };
  const ordersView = <AdminOrders kitchens={kitchens} onError={setError} open={openOrder} onOpen={setOpenOrder} onCount={onCount} />;
  if (tab === "orders" && openOrder) return <>{error && <p role="alert" className="ui-note error">{error}</p>}{ordersView}</>;   // A4 sits over the tabs
  const cityScreen = <AdminCity kitchens={kitchens} people={people} invites={invites} riders={riders} onError={setError} reload={load} view={cityView} onView={setCityView} />;
  if (tab === "city" && cityView.kind !== "list") return <>{error && <p role="alert" className="ui-note error">{error}</p>}{cityScreen}</>;   // A6 and A7 sit over the tabs
  if (tab === "settings" && setView) return (   // an inner Settings screen sits over the tabs
    <>
      <header className="ui-head"><button type="button" className="ui-back" aria-label="Back to settings" onClick={() => setSetView(null)}>{BACK}</button><h1>{settingsTitle(setView)}</h1></header>
      {error && <p role="alert" className="ui-note error">{error}</p>}
      <SettingsInner view={setView} />
    </>
  );
  return (
    <>
      <header className="ui-head"><h1>{head.h}</h1><span className="meta">{head.meta}</span></header>
      {error && <p role="alert" className="ui-note error">{error}</p>}
      {tab === "orders" && ordersView}
      {tab === "numbers" && <div className="ui-scroll"><AdminNumbers live={count.live} kitchens={kitchens} admin /></div>}
      {tab === "city" && cityScreen}
      {tab === "settings" && <AdminSettings onOpen={setSetView} me={me} />}
      <Tabs current={tab} onPick={(t) => { setError(null); setTab(t); }} tabs={[{ key: "orders", label: "Orders", icon: "orders", badge: count.live }, { key: "city", label: "City", icon: "city" }, { key: "numbers", label: "Numbers", icon: "numbers" }, { key: "settings", label: "Settings", icon: "settings" }]} />
    </>
  );
}
