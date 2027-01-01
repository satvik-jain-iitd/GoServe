// The founder's app (CR-0124 and after): the door, four tabs, and the pages that lie over them. What needs him is read when an order changes anywhere (the live line), when an alert comes, and every minute as a net under both.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { claimInvites, HAS_PASSWORD, isAdmin, listInvites, listKitchens, listPeople, listRiders, type Invite, type KitchenRow, type Person, type RiderListRow } from "../lib/admin";
import { isLive, readDay, type Day } from "../lib/adminDay";
import { reloadPage } from "../lib/back";
import { rereadEvery } from "../lib/live";
import { onWorkerWord } from "../lib/phone";
import { ensureSession, getClient, signOutHere } from "../lib/supabase";
import { useAlertLink, useAlerts } from "../lib/useAlerts";
import { Tabs, Waiting } from "../ui";
import { Step } from "../ui/Admin";
import { Ask, FoodPhoto, Line } from "../ui/Ask";
import { Pair } from "../ui/Pair";
import { StaffTop } from "../ui/Staff";
import { AddPerson, AdminCity, SendLink } from "./AdminCity";
import { KitchenForm, KitchenHub, KitchenPhoto, PlacePage } from "./AdminKitchen";
import { DishPage, MenuPage } from "./AdminMenu";
import { AdminNumbers } from "./AdminNumbers";
import { AdminOrders, OrderPage } from "./AdminOrders";
import { AdminSettings, SettingsPage, type SettingsView } from "./AdminSettings";
import type { DecisionKind } from "../brain/diary";
import { readWrongPins, type WrongPin } from "../lib/adminCare";
import { Nine, PinPage, RidersPage, SeatPage, WhoPage } from "./AdminCare";
import { AddPlacePage, MissedPage, NextPlacePage } from "./AdminMissed";
import { GoogleWelcome } from "./OtpSheet";
import { RiderSaidPage } from "./Said";
import type { RiderSaid } from "../lib/riderDay";

type Tab = "orders" | "city" | "numbers" | "settings";
export type Go =
  | { k: "order"; id: string } | { k: "kitchen"; id: string } | { k: "menu"; id: string } | { k: "dish"; kitchen: string; id: string | null } | { k: "details"; id: string | null } | { k: "place"; id: string } | { k: "photo"; id: string }
  | { k: "person" } | { k: "link"; name: string; email: string; kind: Person["kind"] } | { k: "said"; said: RiderSaid } | { k: "set"; view: SettingsView } | { k: "missed" } | { k: "addplace" } | { k: "nextplace"; id: string } | { k: "riders" } | { k: "pin"; p: WrongPin } | { k: "whoin"; id: string } | { k: "seat"; id: string; kind: DecisionKind };
export type City = { kitchens: KitchenRow[]; people: Person[]; invites: Invite[]; riders: RiderListRow[] | null };
export type Me = { email: string | null };

export function AdminScreen() {
  const [allowed, setAllowed] = useState<boolean | null>(null), [failed, setFailed] = useState(false), [hasPassword, setHasPassword] = useState(false), [anonymous, setAnonymous] = useState(true), [me, setMe] = useState<Me>({ email: null });
  const [tab, setTab] = useState<Tab>("orders"), [pages, setPages] = useState<Go[]>([]);
  const [day, setDay] = useState<Day | null>(null), [dayDown, setDayDown] = useState(false), [city, setCity] = useState<City | null>(null), [cityDown, setCityDown] = useState(false), [now, setNow] = useState(() => Date.now());
  const [pins, setPins] = useState<WrongPin[]>([]);
  const go = useCallback((p: Go) => setPages((l) => [...l, p]), []), back = useCallback(() => setPages((l) => l.slice(0, -1)), []), swap = useCallback((p: Go) => setPages((l) => [...l.slice(0, -1), p]), []);

  const load = useCallback(async () => { try { setDay(await readDay(getClient())); setDayDown(false); } catch { setDayDown(true); } setNow(Date.now()); }, []);
  const loadCity = useCallback(async () => {
    const c = getClient();
    try {
      const [kitchens, people, invites, riders] = await Promise.all([listKitchens(c), listPeople(c), listInvites(c).catch(() => []), listRiders(c).catch(() => null)]);   // a failed read of the invites or the riders hides only them
      setCity({ kitchens, people, invites, riders }); setCityDown(false);
    } catch { setCityDown(true); }
  }, []);
  const enter = useCallback(async () => {
    setFailed(false);
    try {
      await ensureSession();
      const c = getClient();
      try { const { data } = await c.auth.getUser(); setAnonymous(data.user?.is_anonymous !== false); setMe({ email: data.user?.email ?? null }); } catch { /* unknown: treat as not signed in */ }
      setHasPassword((await claimInvites(c)) === -1);   // an admin invite that waits for this email is claimed before the check
      const ok = await isAdmin(c);
      setAllowed(ok);
      if (ok) { void readWrongPins(c).catch(() => []).then(setPins); await Promise.all([load(), loadCity()]); }   // the pins are looked at once in a visit: they change with whole deliveries, not with taps
    } catch { setFailed(true); setAllowed((a) => a ?? false); }
  }, [load, loadCity]);
  useEffect(() => { void enter(); }, [enter]);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!allowed) return;
    const soon = () => { clearTimeout(timer.current); timer.current = setTimeout(() => void load(), 400); };   // ten changes in one second are one read
    const c = getClient();
    let stopped = false;
    const line = c.channel("admin-orders").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, soon).subscribe((s) => { if (!stopped && s !== "CLOSED") soon(); });
    const net = rereadEvery(async () => { await load(); await loadCity(); }, 60_000);
    const seen = () => { if (document.visibilityState === "visible") { soon(); void loadCity(); } };
    document.addEventListener("visibilitychange", seen);
    const word = onWorkerWord(soon, () => undefined);
    const tick = setInterval(() => setNow(Date.now()), 20_000);
    return () => { stopped = true; clearTimeout(timer.current); clearInterval(tick); net(); word(); document.removeEventListener("visibilitychange", seen); void c.removeChannel(line); };
  }, [allowed, load, loadCity]);
  // What needs him rings on this phone too. The phone's question comes with the first tap after the sign in, once.
  const { state: alerts, turnOn } = useAlerts("admin", allowed === true), askAlerts = useRef(turnOn);
  askAlerts.current = turnOn;
  useEffect(() => {
    if (!allowed || alerts !== "ask") return;
    const once = () => void askAlerts.current();
    window.addEventListener("click", once, { once: true });
    return () => window.removeEventListener("click", once);
  }, [allowed, alerts]);
  useAlertLink(allowed ? "admin" : undefined, (l) => { if (l.order) { setTab("orders"); setPages([{ k: "order", id: l.order }]); }
    else if (l.see === "numbers") { setTab("numbers"); setPages([]); }
    else if (l.see === "working") { setTab("settings"); setPages([{ k: "set", view: "working" }]); } });
  const top = pages.at(-1), working = !!allowed && top?.k === "set" && top.view === "working";
  useEffect(() => { if (working) void getClient().rpc("notice_seen_v1", { p_kind: "orders_stopped" }).then(() => undefined, () => undefined); }, [working]);   // he looks at it: "Customers cannot order" does not sound again
  const live = useMemo(() => (day?.orders ?? []).filter((o) => isLive(o.status)), [day]);

  const signOut = async () => { try { await signOutHere(); } catch { /* offline */ } reloadPage(); };
  if (allowed === null) return <><StaffTop title="Orders" sub="Loading…" /><Waiting /></>;
  if (!allowed) return anonymous ? <GoogleWelcome title="Admin" sub="The city in one hand." food="roti" error={failed ? "Could not load. Check your internet and try again." : null} /> : (
    <Ask look="staff" label="Not an admin" title="Not an admin account" sub={hasPassword ? HAS_PASSWORD : "Ask the owner to add this account."} photo={<FoodPhoto food="roti" />}>
      <Line text={failed ? "Could not load. Check your internet and try again." : null} wrong />
      <p className="ks-signed">Signed in as <b>{me.email ?? "this account"}</b></p>
      <Pair parts={[{ icon: "out", word: "Sign out", onClick: () => void signOut() }, { icon: "retry", word: "Check again", kind: "main", onClick: () => reloadPage() }]} />
    </Ask>
  );

  const kitchens = city?.kitchens ?? [], kitchen = (id: string) => kitchens.find((k) => k.id === id);
  const tabs = <Tabs current={tab} onPick={setTab} tabs={[{ key: "orders", label: "Orders", icon: "orders", badge: live.length }, { key: "city", label: "City", icon: "city" }, { key: "numbers", label: "Numbers", icon: "numbers" }, { key: "settings", label: "Settings", icon: "settings" }]} />;
  const page = (p: Go) => {
    switch (p.k) {
      case "order": return <OrderPage id={p.id} fresh={day} now={now} onBack={back} onChanged={load} />;
      case "person": return <AddPerson kitchens={kitchens} onBack={back} onAdded={async (r) => { await loadCity(); if (r) swap({ k: "link", ...r }); else back(); }} />;
      case "link": return <SendLink {...p} onBack={back} />;
      case "said": return <RiderSaidPage said={p.said} sub="The rider, last 7 days" onBack={back} />;
      case "riders": return <RidersPage kitchens={kitchens} riders={city?.riders ?? []} now={now} onBack={back} />;
      case "pin": return <PinPage p={p.p} onBack={back} onDone={() => { setPins((l) => l.filter((x) => x.order !== p.p.order)); back(); }} />;
      case "whoin": case "seat": { const k = kitchen(p.id); return !k ? null : p.k === "seat" ? <SeatPage k={k} kind={p.kind} now={now} onBack={back} /> : <Nine k={k} go={go} onBack={back} />; }
      case "set": if (p.view === "who") return <WhoPage kitchens={kitchens} go={go} onBack={back} />; return <SettingsPage view={p.view} me={me} onBack={back} onReset={async () => { await load(); await loadCity(); }} />;
      case "missed": return <MissedPage kitchens={kitchens} go={go} onBack={back} />;
      case "addplace": return <AddPlacePage kitchens={kitchens} onBack={back} />;
      case "nextplace": return <NextPlacePage id={p.id} kitchens={kitchens} go={go} onBack={back} />;
      case "details": return <KitchenForm k={p.id ? kitchen(p.id) ?? null : null} onBack={back} onSaved={async () => { await loadCity(); back(); }} />;
      default: {
        const k = kitchen(p.k === "dish" ? p.kitchen : p.id);
        if (!k) return <><StaffTop title="Kitchen" sub={city ? "It is gone" : "Loading…"} onBack={back} /><Waiting /></>;
        if (p.k === "kitchen") return <KitchenHub k={k} city={city!} live={live} now={now} go={go} onBack={back} onChanged={async () => { await loadCity(); await load(); }} />;
        if (p.k === "menu") return <MenuPage k={k} onBack={back} go={go} />;
        if (p.k === "dish") return <DishPage k={k} id={p.id} onBack={back} />;
        if (p.k === "photo") return <KitchenPhoto k={k} onBack={back} onAnswered={async () => { await load(); back(); }} />;
        return <PlacePage k={k} onBack={back} onSaved={async () => { await loadCity(); back(); }} />;
      }
    }
  };
  return (
    <>
      {pages.map((_, i) => <Step key={i} onBack={() => setPages((l) => l.slice(0, i))} />)}
      {top ? <Fresh key={`${pages.length}${JSON.stringify(top)}`}>{page(top)}</Fresh> : <>
        {tab === "orders" && <AdminOrders pins={pins} day={day} down={dayDown} now={now} onAgain={load} go={go} />}
        {tab === "city" && <AdminCity city={city} down={cityDown} live={live} now={now} go={go} onAgain={loadCity} />}
        {tab === "numbers" && <AdminNumbers go={go} live={live.length} onCity={() => setTab("city")} />}
        {tab === "settings" && <AdminSettings go={go} me={me} />}
        {tabs}
      </>}
    </>
  );
}
/** Another page starts with its own state and at its own top. */
const Fresh = ({ children }: { children: React.ReactNode }) => <>{children}</>;
