// CR-0129 to 0131, 0133, 0171: one kitchen as a page of doors, one form for a new and an old kitchen, its place and its reach on one map, the photo of the day, and how it leaves.
import { useEffect, useRef, useState } from "react";
import type { Map as LMap } from "leaflet";
import { addKitchen, listDishes, locOf, offInfoOf, parsePins, setKitchenDetails, setKitchenPlace, turnKitchenOn, type DishRow, type KitchenRow, type Loc, type OffInfo } from "../lib/admin";
import { dayWord, kitchenHead, kitchenLeaves, kitchenState, photoAnswer, readNumbers, indiaDay, showNumber, time, type AdminRow } from "../lib/adminDay";
import { clock, readSaid } from "../lib/kitchenDay";
import { photoUrl } from "../lib/kitchenPage";
import { findAddress, type Place } from "../lib/locate";
import { formatRupees } from "../lib/money";
import { placeSearch, usePlaces } from "../lib/placeSearch";
import { tileUrl } from "../lib/riderMap";
import { getClient } from "../lib/supabase";
import { kitchenProblem } from "../lib/validate";
import { By, Counter, Field, Inner, Photo, Stats, Step, Two, TypeSheet } from "../ui/Admin";
import { Pair } from "../ui/Pair";
import { Quiet, Row, Sign } from "../ui/Staff";
import { InviteRow, nameOf, usePeople } from "./AdminCity";
import type { City, Go } from "./AdminScreen";

type DayPhoto = { object: string; state: string; taken_at: string } | null;
const readPhoto = async (id: string): Promise<DayPhoto> => { const { data, error } = await getClient().rpc("kitchen_photo_today_v1", { p_kitchen: id }); if (error) throw error; return (data ?? null) as DayPhoto; };
const km = (m: number) => `${(m / 1000).toFixed(1).replace(/\.0$/, "")} km`;
/** "Green Park" of "12, Lane 3, Green Park, Delhi 110016": the last part that names a place. */
export const areaOf = (k: { address: string | null; city?: string | null }): string => { const parts = (k.address ?? "").split(",").map((p) => p.replace(/\b\d{6}\b/, "").trim()).filter((p) => p && p.toLowerCase() !== (k.city ?? "").trim().toLowerCase()); return parts.at(-1) ?? k.city ?? "The place"; };
const placeLine = (k: KitchenRow) => (locOf(k) ? `${areaOf(k)} · up to ${km(k.radius_m ?? 3000)}` : "Not set. No rider can be picked.");

export function KitchenHub({ k, city, live, now, go, onBack, onChanged }: { k: KitchenRow; city: City; live: AdminRow[]; now: number; go: (p: Go) => void; onBack: () => void; onChanged: () => Promise<void> }) {
  const [day, setDay] = useState<{ orders: number; cash: number } | null>(null), [food, setFood] = useState<number | null | undefined>(undefined), [photo, setPhoto] = useState<DayPhoto>(null), [dishes, setDishes] = useState<DishRow[] | null>(null), [off, setOff] = useState<OffInfo | null>(null);
  const [leaving, setLeaving] = useState(false), [word, setWord] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const people = usePeople(onChanged, go), mine = live.filter((o) => o.kitchen_id === k.id).length, s = kitchenState(k, mine, now);
  useEffect(() => {
    let on = true;
    const c = getClient(), quiet = () => undefined;
    readNumbers(c, indiaDay()).then((n) => { const r = n.kitchens.find((x) => x.id === k.id); if (on) setDay({ orders: r?.orders ?? 0, cash: r?.cash_paise ?? 0 }); }, quiet);
    readSaid(c, k.id).then((x) => { if (on) setFood(x.food); }, quiet);
    readPhoto(k.id).then((p) => { if (on) setPhoto(p); }, quiet);
    listDishes(c, k.id).then((d) => { if (on) setDishes(d); }, quiet);
    if (!k.active) void offInfoOf(c, k.id).then((x) => { if (on) setOff(x); });
    return () => { on = false; };
  }, [k.id, k.active, live.length]);
  const staff = city.people.filter((p) => p.kind === "kitchen" && p.kitchen_id === k.id), asked = city.invites.filter((i) => i.kind === "kitchen" && i.kitchen_id === k.id), out = (dishes ?? []).filter((d) => d.available === false).length;
  const act = async (f: () => Promise<string | null>) => { setBusy(true); setError(null); const e = await f(); setBusy(false); if (e) { setError(e); return; } setLeaving(false); setWord(""); await onChanged(); };
  const doors = <>
    <Row sign="bowl" title="Menu" sub={dishes ? `${dishes.length} ${dishes.length === 1 ? "dish" : "dishes"}${k.active && out ? `, ${out} sold out` : ""}` : "Loading…"} onClick={() => go({ k: "menu", id: k.id })} />
    <Row sign="place" tone={locOf(k) ? undefined : "y"} title="Place and reach" sub={placeLine(k)} onClick={() => go({ k: "place", id: k.id })} />
    <Row sign="pen" title="Details" sub={`${k.opens_at && k.closes_at ? `${clock(k.opens_at)} to ${clock(k.closes_at)}` : "No hours set"} · cooks in ${k.prep_minutes ?? 20} min`} onClick={() => go({ k: "details", id: k.id })} />
  </>;
  if (!k.active) return (
    <Inner title={k.name} sub={off ? `Off since ${dayWord(off.at)}` : "Off"} onBack={onBack} text={error} loud foot={[...(k.phone ? [{ icon: "call" as const, word: "Call", href: `tel:${k.phone}` }] : []), { icon: "power", word: "Turn back on", kind: "main", busy, onClick: () => void act(() => turnKitchenOn(getClient(), k.id)) }]}>
      <div className="ks-card y" role="status"><h2>This kitchen is off</h2><p>Customers cannot see it or order from it.{off && ` Turned off by ${nameOf({ email: off.by })}, ${dayWord(off.at)}, ${time(Date.parse(off.at))}.`}</p></div>
      <div className="ks-list">{doors}</div>
      <h2 className="ks-group">Staff</h2>
      {staff.length ? <><div className="ks-list">{staff.map((p) => <Row key={p.user_id} sign="user" title={nameOf(p)} sub={p.email ?? ""} />)}</div><By>They finish {mine === 1 ? "the last order" : mine ? `the last ${mine} orders` : "the cash of today"}, then they are taken off.</By></> : <By>Taken off when the kitchen was turned off. Add them again after you turn it on.</By>}
    </Inner>
  );
  const waits = photo?.state === "waiting";
  return (
    <>
      <Inner title={k.name} sub={kitchenHead(k, s.state)} onBack={onBack} text={people.note} foot={[k.phone ? { icon: "call", word: "Call the kitchen", href: `tel:${k.phone}` } : { icon: "call", word: "No number yet", off: true }]}>
        <div className="ks-card"><Stats list={[[day ? String(day.orders) : "–", "Orders today"], [day ? formatRupees(day.cash) : "–", "Cash today"], [food == null ? "–" : food.toFixed(1), "Food, 7 days"]]} /></div>
        <div className="ks-list">
          <Row sign="cam" image={photo ? photoUrl(photo.object) : null} title="Photo of today's food" sub={!photo ? "Not taken yet" : waits ? "New from the kitchen" : photo.state === "used" ? "On the menu today" : "Not used today"} {...(waits ? { right: <button type="button" className="do" aria-label="Look at the photo" onClick={() => go({ k: "photo", id: k.id })}>Look</button> } : { onClick: photo ? () => go({ k: "photo", id: k.id }) : undefined })} />
          {doors}
        </div>
        <h2 className="ks-group">Staff</h2>
        <div className="ks-list">{!staff.length && !asked.length && <Row sign="user" tone="y" title="No staff yet" sub="Without staff nobody hears an order" right={<button type="button" className="do" onClick={() => go({ k: "person" })}>Add</button>} />}{staff.map((p) => <Row key={p.user_id} sign="user" title={nameOf(p)} sub={p.email ?? ""} onClick={() => people.setOpen({ s: "person", p })} />)}{asked.map((i) => <InviteRow key={i.id} i={i} onOpen={() => people.setOpen({ s: "invite", i })} />)}</div>
        <h2 className="ks-group">Leaving GoServe</h2>
        <div className="ks-list"><Row sign="off" danger title="Remove this kitchen" sub="It asks once more" onClick={() => setLeaving(true)} /></div>
      </Inner>
      {people.sheet}
      {leaving && <TypeSheet title={`Remove ${k.name}?`} sub="Customers stop seeing it at once. Nothing is deleted." facts={[["Stops", "New orders, the menu, and every staff sign‑in."], ["Finishes", mine ? `${mine} ${mine === 1 ? "order" : "orders"} already placed, and today's cash.` : "Today's cash."], ["Stays", "Past orders and numbers. You can turn it back on."]]}
        word="REMOVE" act="Remove" icon="power" keep="Keep it" value={word} onValue={setWord} busy={busy} error={error} onDo={() => void act(() => kitchenLeaves(getClient(), k.id))} onClose={() => { setLeaving(false); setWord(""); setError(null); }} />}
    </>
  );
}

export function KitchenPhoto({ k, onBack, onAnswered }: { k: KitchenRow; onBack: () => void; onAnswered: () => Promise<void> }) {
  const [p, setP] = useState<DayPhoto | undefined>(undefined), [busy, setBusy] = useState<boolean | null>(null), [error, setError] = useState<string | null>(null);
  const load = () => void readPhoto(k.id).then(setP, () => setError("Could not load the photo. Check your internet."));
  useEffect(load, [k.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  const say = async (use: boolean) => { if (!p) return; setBusy(use); setError(null); const e = await photoAnswer(getClient(), k.id, p.object, use); setBusy(null); if (e) { setError(e); load(); } else await onAnswered(); };
  return (
    <Inner title="Photo of today's food" sub={p ? `${k.name} · ${time(Date.parse(p.taken_at))}` : k.name} onBack={onBack} text={error} loud foot={p ? [{ icon: "close", word: "Not this one", kind: "warn", busy: busy === false, onClick: () => void say(false) }, { icon: "check", word: "Use it today", kind: "main", busy: busy === true, onClick: () => void say(true) }] : undefined}>
      {p ? <><Photo src={photoUrl(p.object)} no="Today" today h="day" /><div className="as-lead flat"><b>This is how customers see it</b><small>It opens the menu of this kitchen today. If you say no, the menu starts with your first banner photo.</small></div></> : p === null && <Quiet sign="cam" title="No photo today">The kitchen has not taken one yet.</Quiet>}
    </Inner>
  );
}

type Form = { name: string; phone: string; cooks: string; fssai: string; opensAt: string; closesAt: string; address: string; city: string; pins: string; loc: Loc | null; reach: number };
const formOf = (k: KitchenRow | null): Form => ({ name: k?.name ?? "", phone: showNumber(k?.phone), cooks: k ? String(k.prep_minutes ?? 20) : "", fssai: k?.fssai ?? "", opensAt: k?.opens_at?.slice(0, 5) ?? "", closesAt: k?.closes_at?.slice(0, 5) ?? "", address: k?.address ?? "", city: k?.city ?? "", pins: (k?.pin_codes ?? []).join(", "), loc: k ? locOf(k) : null, reach: k?.radius_m ?? 3000 });
export function KitchenForm({ k, onBack, onSaved }: { k: KitchenRow | null; onBack: () => void; onSaved: () => Promise<void> }) {
  const [f, setF] = useState<Form>(() => formOf(k)), [map, setMap] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const set = (key: keyof Form) => (v: string) => { setF((o) => ({ ...o, [key]: v })); setError(null); }, digits = (key: keyof Form, max: number) => (v: string) => set(key)(v.replace(/\D/g, "").slice(0, max));
  const save = async () => {
    const phone = f.phone.replace(/\D/g, ""), cooks = f.cooks || "20", wrong = kitchenProblem({ ...f, phone, cooks });
    if (wrong) return setError(wrong);
    setBusy(true); setError(null);
    const d = { name: f.name.trim(), address: f.address.trim(), city: f.city, phone, pins: parsePins(f.pins).pins, opensAt: f.opensAt, closesAt: f.closesAt, cooks: Number(cooks), fssai: f.fssai, loc: f.loc, reach: f.loc ? f.reach : undefined };
    const e = k ? await setKitchenDetails(getClient(), k.id, d) : await addKitchen(getClient(), d);
    if (e) { setBusy(false); return setError(e); }
    await onSaved();
  };
  if (map) return <><Step onBack={() => setMap(false)} /><PlaceMap name={f.name} loc={f.loc} reach={f.reach} pins={parsePins(f.pins).pins} address={f.address} onBack={() => setMap(false)} onSave={async (loc, reach, words) => { setF((o) => ({ ...o, loc, reach, address: o.address || words?.address || "", pins: o.pins || words?.pin || "" })); setMap(false); return null; }} /></>;
  const time2 = (key: "opensAt" | "closesAt", label: string) => <Field label={label} type="time" sign="clock" aria-label={label} className={f[key] ? undefined : "none"} value={f[key]} onChange={set(key)} />;
  return (
    <Inner title={k ? "Details" : "Add a kitchen"} sub={k?.name ?? "Closed until its own staff open it"} onBack={onBack} text={error} loud foot={[{ icon: "close", word: k ? "Cancel" : "Not now", onClick: onBack }, { icon: "check", word: k ? "Save" : "Save kitchen", kind: "main", busy, onClick: () => void save() }]}>
      <div className="as-form top">
        <Field label="Kitchen name" placeholder="Name" maxLength={60} autoComplete="off" autoFocus={!k} value={f.name} onChange={set("name")} />
        <Two><Field label="Phone" type="tel" inputMode="numeric" autoComplete="off" placeholder="10 digits" value={f.phone} onChange={set("phone")} /><Minutes label="Cooks in" placeholder="20 min" value={f.cooks} onChange={digits("cooks", 3)} /></Two>
        <Field label="Food licence (FSSAI)" inputMode="numeric" autoComplete="off" placeholder="14 digits" value={f.fssai} onChange={digits("fssai", 14)} />
        <Two>{time2("opensAt", "Opens at")}{time2("closesAt", "Closes at")}</Two>
      </div>
      <By>14 digits, from the licence on the kitchen's wall. It prints on every receipt.</By>
      <div className="as-form">
        <h2 className="ks-group">Where it is</h2>
        {f.loc ? <><MiniMap at={f.loc} /><Row sign="place" title={areaOf({ address: f.address, city: f.city })} sub={`Up to ${km(f.reach)}${f.loc.at ? ` · set on ${dayWord(f.loc.at)}` : ""}`} onClick={() => setMap(true)} /></> : <Row sign="place" tone="y" title="Set the place and the reach" sub="Without it no rider can be picked" onClick={() => setMap(true)} />}
        <Field label="Address" placeholder="Shop, lane, area" maxLength={200} autoComplete="off" value={f.address} onChange={set("address")} />
        <Two><Field label="City" placeholder="Delhi" autoComplete="off" value={f.city} onChange={set("city")} /><Field label="Pin codes" placeholder="110016" inputMode="numeric" autoComplete="off" value={f.pins} onChange={set("pins")} /></Two>
      </div>
    </Inner>
  );
}
/** The number with its word in the same field: "20 min". */
const Minutes = ({ value, onChange, ...o }: { label: string; placeholder?: string; value: string; onChange: (v: string) => void }) => <Field {...o} inputMode="numeric" autoComplete="off" value={value && `${value} min`} onChange={(v) => { const d = v.replace(/\D/g, ""); onChange(value && !v.includes("min") && d === value ? d.slice(0, -1) : d); }} />;

export function PlacePage({ k, onBack, onSaved }: { k: KitchenRow; onBack: () => void; onSaved: () => Promise<void> }) {
  return <PlaceMap name={k.name} loc={locOf(k)} reach={k.radius_m ?? 3000} pins={k.pin_codes} address={[k.address, k.city && !(k.address ?? "").toLowerCase().includes(k.city.toLowerCase()) ? k.city : "", ""].filter(Boolean).join(", ") + (k.pin_codes[0] && !(k.address ?? "").includes(k.pin_codes[0]) ? ` ${k.pin_codes[0]}` : "")} onBack={onBack}
    onSave={async (loc, reach) => { const e = await setKitchenPlace(getClient(), k.id, loc, reach); if (!e) await onSaved(); return e; }} />;
}
const DELHI: Place = { lat: 28.6139, lng: 77.209 }, TILES = tileUrl(import.meta.env.VITE_MAP_TILES), STEP = 500, LEAST = 500, MOST = 10_000;
const perPixel = (lat: number, zoom: number) => (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (256 * 2 ** zoom);
const both = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
/** CR-0131: the kitchen stands in the middle and the map moves under it; the ring is the reach, true to the map at every zoom. */
function PlaceMap({ loc, reach: was, pins, address, onBack, onSave }: { name: string; loc: Loc | null; reach: number; pins: string[]; address: string; onBack: () => void; onSave: (l: Loc, reach: number, words: { address: string; pin: string } | null) => Promise<string | null> }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null), moved = useRef(false), asks = useRef(0);
  const [reach, setReach] = useState(was), [mpp, setMpp] = useState<number | null>(null), [at, setAt] = useState<Place>(loc ?? DELHI), [words, setWords] = useState<{ address: string; pin: string } | null>(null), [placed, setPlaced] = useState(!!loc), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState(""), { found } = usePlaces(q, placeSearch, at);
  const fit = (m: LMap, r: number) => { const s = m.getSize(), room = Math.min(s.x * 0.72, (s.y - 40) * 0.822); m.setZoom(Math.log2((40_075_016.686 * Math.cos((m.getCenter().lat * Math.PI) / 180) * room) / (256 * 2 * r)), { animate: false }); };
  useEffect(() => {
    let gone = false;
    void Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]).then(([L]) => {
      if (gone || !box.current) return;
      const m = L.map(box.current, { zoomControl: false, attributionControl: false, keyboard: false, zoomSnap: 0, minZoom: 9, maxZoom: 18 }).setView([at.lat, at.lng], 13, { animate: false });
      if (TILES) L.tileLayer(TILES, { maxZoom: 19 }).addTo(m);
      map.current = m;
      const scale = () => setMpp(perPixel(m.getCenter().lat, m.getZoom()));
      m.on("zoom zoomend", scale);
      m.on("dragstart", () => { moved.current = true; });
      m.on("moveend", () => {
        scale();
        if (!moved.current) return;
        const c = m.getCenter(), n = ++asks.current;
        setPlaced(true); setAt({ lat: c.lat, lng: c.lng });
        setTimeout(() => { if (n === asks.current && !gone) void findAddress(c.lat, c.lng).then((w) => { if (n === asks.current && !gone) setWords(w); }, () => undefined); }, 400);
      });
      fit(m, was); scale();
      // A new kitchen: he stands in it, or not. When this phone may already tell its place the map goes there; it never asks for it.
      if (!loc) void navigator.permissions?.query({ name: "geolocation" }).then((p) => { if (p.state === "granted") navigator.geolocation.getCurrentPosition((g) => { if (gone || moved.current || map.current !== m) return; moved.current = true; m.setView([g.coords.latitude, g.coords.longitude], m.getZoom(), { animate: false }); }, () => undefined, { maximumAge: 60_000, timeout: 10_000 }); }, () => undefined);
    });
    return () => { gone = true; map.current?.remove(); map.current = null; };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const grow = (d: number) => { const r = Math.min(MOST, Math.max(LEAST, reach + d)); setReach(r); const m = map.current; if (m && mpp) { const px = (2 * r) / mpp, room = Math.min(m.getSize().x, m.getSize().y); if (px > room * 0.95 || px < 90) fit(m, r); } };
  const pick = (h: { lat: number; lng: number; name: string; address: string; pin: string }) => { moved.current = false; asks.current++; setQ(""); setPlaced(true); setAt({ lat: h.lat, lng: h.lng }); setWords({ address: [h.name, h.address].filter(Boolean).join(", "), pin: h.pin }); map.current?.setView([h.lat, h.lng], map.current.getZoom(), { animate: false }); };
  const save = async () => { setBusy(true); setError(null); const e = await onSave({ lat: at.lat, lng: at.lng, accuracy: null, at: new Date().toISOString() }, reach, words); setBusy(false); if (e) setError(e); };
  const px = mpp ? Math.round((2 * reach) / mpp) : 0;
  return (
    <>
      <header className="ks-top sub map">
        <button type="button" className="ks-back" aria-label="Back" onClick={onBack}><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg></button>
        <label className="as-find"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="6.500" /><path d="M20 20l-4.200-4.200" /></svg><input type="search" aria-label="Search an area or address" placeholder="Search an area or address" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </header>
      <div className="as-map">
        <div ref={box} aria-label="The map. Move it until the kitchen stands in the middle." role="application" />
        {px > 0 && <><span className="as-ring" style={{ width: px, height: px }} aria-hidden="true" /><span className="as-km" style={{ bottom: `calc(50% + ${Math.round(px / 2 - 14)}px)` }} aria-hidden="true">{km(reach)}</span></>}
        <span className="as-hat" aria-hidden="true"><Sign name="hat" size={22} stroke={1.8} /></span>
        <span className="mono ui-pinmap-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></span>
        {q.trim().length > 0 && found && <div className="as-found" role="listbox" aria-label="Places">{found.hits.length ? found.hits.slice(0, 5).map((h, i) => <button key={i} type="button" role="option" aria-selected={false} onClick={() => pick(h)}><b>{h.name}</b><br />{h.address}</button>) : found.words && <p className="as-by" style={{ padding: 15 }}>{found.words}</p>}</div>}
      </div>
      <section className="as-panel" aria-label="Place and reach">
        <h1>Place and reach</h1>
        <p>{placed ? words?.address ?? address : "Move the map until the kitchen stands in the middle."}</p>
        <div className="af"><span className="lb">Delivers up to</span><Counter label="Delivers up to" words={km(reach)} less={reach <= LEAST} more={reach >= MOST} onLess={() => grow(-STEP)} onMore={() => grow(STEP)} />{pins.length > 0 && <small>Pin {pins.length === 1 ? "code" : "codes"} {both(pins)} {pins.length === 1 ? "is" : "are"} served too, even outside the circle.</small>}</div>
        {error && <p role="alert" className="ui-field-error">{error}</p>}
        <Pair parts={[{ icon: "close", word: "Cancel", onClick: onBack }, { icon: "check", word: "Save", kind: "main", off: !placed, busy, onClick: () => void save() }]} />
      </section>
    </>
  );
}
/** A still map in the form: it takes no tap, the row under it opens the page. */
function MiniMap({ at }: { at: Place }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false, m: LMap | null = null;
    void Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]).then(([L]) => { if (gone || !box.current) return; m = L.map(box.current, { zoomControl: false, attributionControl: false, keyboard: false, dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false }).setView([at.lat, at.lng], 13, { animate: false }); if (TILES) L.tileLayer(TILES, { maxZoom: 19 }).addTo(m); });
    return () => { gone = true; m?.remove(); };
  }, [at.lat, at.lng]);
  return <div className="as-mini" aria-hidden="true"><div ref={box} /><span className="as-ring" style={{ width: 210, height: 210 }} /><span className="as-hat"><Sign name="hat" size={22} stroke={1.8} /></span></div>;
}
