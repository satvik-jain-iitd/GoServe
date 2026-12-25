// CR-0143 (A1, 9): the orders we could not take, on a map and in plain reasons, and where to open next. A place he could rent is scored by the people who asked inside its ring.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as LMap } from "leaflet";
import { addPlace, bandLine, bandShort, bubblesOf, missedOf, missedWhy, nearest, rankedOf, REACH, readMissed, readNext, readyToTell, removePlace, tellArea, type Bubble, type MissedRead, type NextRead } from "../lib/adminMissed";
import type { KitchenRow } from "../lib/admin";
import { indiaDay } from "../lib/adminDay";
import { formatRupees } from "../lib/money";
import { tileUrl } from "../lib/riderMap";
import { getClient } from "../lib/supabase";
import { Waiting } from "../ui";
import { AskSheet, By, Field, Inner, Stats } from "../ui/Admin";
import { Row, Sign } from "../ui/Staff";
import type { Go } from "./AdminScreen";

type At = { lat: number; lng: number };
const DELHI: At = { lat: 28.6139, lng: 77.209 }, TILES = tileUrl(import.meta.env.VITE_MAP_TILES);
const Pin = () => <svg viewBox="0 0 24 24" width="40" height="40" strokeWidth="1.6" strokeLinejoin="round"><path d="M12 22s-7-6-7-11.500a7 7 0 0 1 14 0C19 16 12 22 12 22z" /><circle cx="12" cy="10.500" r="2.500" /></svg>;
let last: { missed: MissedRead; next: NextRead | null } | null = null;   // what was last seen stands while the new answer comes

/** A map in a card. at: the middle, with the hat and, with a ring, 2.5 km true to the map. Without it the map holds every bubble. onMove: he moves the map under the hat. */
export function CardMap({ bubbles, kitchens = [], at, ring, onMove, pair, label }: { bubbles: Bubble[]; kitchens?: At[]; at?: At; ring?: boolean; onMove?: (p: At) => void; pair?: { pin: At; spot: At; name: string }; label: string }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null), [, draw] = useState(0), move = useRef(onMove);
  move.current = onMove;
  const pts = JSON.stringify([bubbles, kitchens, pair]);
  useEffect(() => {
    let gone = false;
    void Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]).then(([L]) => {
      if (gone || !box.current) return;
      const m = L.map(box.current, { zoomControl: false, attributionControl: false, keyboard: false, zoomSnap: 0, minZoom: 4, maxZoom: pair ? 18 : 17, ...(onMove ? {} : { dragging: false, touchZoom: false, doubleClickZoom: false, scrollWheelZoom: false }) });
      if (TILES) L.tileLayer(TILES, { maxZoom: 19 }).addTo(m);
      const s = m.getSize();
      if (at) m.setView([at.lat, at.lng], Math.log2((40_075_016.686 * Math.cos((at.lat * Math.PI) / 180) * Math.min(196, s.y * 0.75)) / (256 * 2 * REACH)), { animate: false });
      else { const all = [...bubbles, ...kitchens, ...(pair ? [pair.pin, pair.spot] : [])].map((p) => [p.lat, p.lng] as [number, number]); if (all.length > 1) m.fitBounds(L.latLngBounds(all), { padding: pair ? [90, 70] : [36, 36], maxZoom: pair ? 18 : 13, animate: false }); else m.setView(all[0] ?? [DELHI.lat, DELHI.lng], 11, { animate: false }); }
      map.current = m; draw((n) => n + 1);
      m.on("move zoom", () => draw((n) => n + 1));
      m.on("moveend", () => { const c = m.getCenter(); move.current?.({ lat: c.lat, lng: c.lng }); });
    });
    return () => { gone = true; map.current?.remove(); map.current = null; };
  }, [pts, at?.lat, at?.lng]);   // eslint-disable-line react-hooks/exhaustive-deps
  const m = map.current, px = (p: At) => { const q = m!.latLngToContainerPoint([p.lat, p.lng]); return { left: q.x, top: q.y }; };
  const wide = m ? (2 * REACH * 256 * 2 ** m.getZoom()) / (40_075_016.686 * Math.cos((m.getCenter().lat * Math.PI) / 180)) : 0;
  return (
    <div className={at || pair ? "as-card-map tall" : "as-card-map"} role="group" aria-label={label}>
      <div ref={box} className="as-card-map-in" />
      {m && ring && <span className="as-ring" style={{ width: Math.round(wide), height: Math.round(wide) }} aria-hidden="true" />}
      {at && <span className="as-hat" aria-hidden="true"><Sign name="hat" size={22} stroke={1.9} /></span>}
      {m && pair && (() => { const a = px(pair.pin), b = px(pair.spot); return <>
        <svg className="as-pair" aria-hidden="true"><line x1={a.left} y1={a.top} x2={b.left} y2={b.top} /></svg>
        <span className="as-pin" style={a} aria-hidden="true"><Pin /></span><span className="as-pin-word" style={a}>{pair.name}</span><span className="as-pin y" style={b} aria-hidden="true"><Pin /></span><span className="as-pin-word y" style={b}>The rider's spot</span></>; })()}
      {m && kitchens.map((k, i) => <span key={`k${i}`} className="as-bub kitchen" style={px(k)} role="img" aria-label="Our kitchen"><Sign name="hat" size={20} /></span>)}
      {m && bubbles.map((b, i) => <span key={i} className={b.n === null ? "as-bub few" : "as-bub"} style={px(b)} role="img" aria-label={b.n === null ? "Fewer than 3 people" : `${b.n} asked here`}>{b.n}</span>)}
      <span className="mono as-card-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a></span>
    </div>
  );
}
const useNext = () => {
  const [next, setNext] = useState<NextRead | null | undefined>(last?.next ?? undefined);
  const load = useCallback(async () => { const n = await readNext(getClient()).catch(() => null); if (last) last.next = n; setNext(n); return n; }, []);
  useEffect(() => { void load(); }, [load]);
  return { next, load };
};
export function MissedPage({ kitchens, go, onBack }: { kitchens: KitchenRow[]; go: (p: Go) => void; onBack: () => void }) {
  const [m, setM] = useState<MissedRead | null>(last?.missed ?? null), [down, setDown] = useState(false), { next } = useNext();
  const load = useCallback(async () => { setDown(false); const x = await readMissed(getClient(), indiaDay(6), indiaDay()).catch(() => null); if (x) { last = { missed: x, next: last?.next ?? null }; setM(x); } else setDown(true); }, []);
  useEffect(() => { void load(); }, [load]);
  const lost = useMemo(() => (m ? missedOf(m) : []), [m]), why = m ? missedWhy(lost, m.dishes) : [], ranked = useMemo(() => (next ? rankedOf(next, kitchens, Date.now()) : []), [next, kitchens]);
  const bubbles = next ? bubblesOf(lost, next.centres) : [], ours = kitchens.filter((k) => k.active && k.lat != null && k.lng != null).map((k) => ({ lat: k.lat!, lng: k.lng! }));
  if (!m) return <Inner title="Orders we missed" sub="Last 7 days" onBack={onBack} text={down ? "Could not load. Check your internet." : null} loud foot={down ? [{ icon: "retry", word: "Try again", kind: "main", onClick: () => void load() }] : undefined}><Waiting /></Inner>;
  return (
    <Inner title="Orders we missed" sub="Last 7 days" onBack={onBack} foot={[{ icon: "plus", word: "Add a place", onClick: () => go({ k: "addplace" }) }]}>
      {next !== undefined && <CardMap bubbles={bubbles} kitchens={ours} label="Where people asked and no kitchen reaches" />}
      {lost.length === 0 ? <By>No order was turned away in these days.</By> : <>
        <h2 className="ks-group">Why<span>{lost.length}</span></h2>
        <div className="ks-list">{why.map((w) => <Row key={w.title} sign={w.sign} title={w.title} sub={w.sub} right={<span className="m">{w.n}</span>} />)}</div>
      </>}
      {ranked.length > 0 && <><h2 className="ks-group">Where to open next</h2><div className="ks-list">{ranked.map((r) => <Row key={r.placeId} sign="hat" title={r.name} sub={bandLine(r.band.chose)} onClick={() => go({ k: "nextplace", id: r.placeId })} />)}</div></>}
    </Inner>
  );
}
export function AddPlacePage({ kitchens, onBack }: { kitchens: KitchenRow[]; onBack: () => void }) {
  const near = kitchens.find((k) => k.active && k.lat != null && k.lng != null), [start] = useState<At>(near ? { lat: near.lat!, lng: near.lng! } : DELHI), at = useRef(start);
  const [name, setName] = useState(""), [rent, setRent] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), ok = name.trim().length > 0 && rent !== "";
  const save = async () => { setBusy(true); setError(null); const no = await addPlace(getClient(), name, at.current, Number(rent)).catch(() => "Could not save. Tap Save again."); setBusy(false); if (no) setError(no); else onBack(); };
  return (
    <Inner title="Add a place" sub="A shop you could rent" onBack={onBack} text={error} loud foot={[{ icon: "close", word: "Cancel", off: busy, onClick: onBack }, { icon: "check", word: "Save", kind: ok ? "main" : "asleep", off: !ok, busy, onClick: () => void save() }]}>
      <CardMap bubbles={[]} at={start} ring onMove={(p) => { at.current = p; }} label="Move the map until the shop stands in the middle" />
      <By>Move the map until the shop stands in the middle. The ring is 2.5 km.</By>
      <div className="as-form"><Field label="Name" value={name} maxLength={60} onChange={setName} /><Field label="Rent for a month" inputMode="numeric" value={rent === "" ? "" : formatRupees(Number(rent) * 100)} onChange={(v) => setRent(v.replace(/\D/g, "").slice(0, 7))} /></div>
    </Inner>
  );
}
export function NextPlacePage({ id, kitchens, go, onBack }: { id: string; kitchens: KitchenRow[]; go: (p: Go) => void; onBack: () => void }) {
  const { next, load } = useNext(), [ask, setAsk] = useState<"remove" | "tell" | null>(null), [area, setArea] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const p = next?.places.find((x) => x.id === id), r = useMemo(() => (next ? rankedOf(next, kitchens, Date.now()).find((x) => x.placeId === id) : undefined), [next, kitchens, id]);
  if (!p || !r || !next) return <Inner title="A place" sub={next === undefined ? "Loading…" : "It is gone"} onBack={onBack}><Waiting /></Inner>;
  const bubbles = r.pins.flatMap((x) => (next.centres[x.pin] ? [{ ...next.centres[x.pin], n: "hidden" in x.show ? null : x.show.lookers }] : [])), near = nearest(p, kitchens), tell = readyToTell(p, next, kitchens);
  const act = async (f: () => Promise<string | null>, then: () => void) => { setBusy(true); setError(null); const no = await f().catch(() => "Could not save. Try again."); setBusy(false); if (no) setError(no); else then(); };
  return (
    <>
      <Inner title={p.name} sub="What we know about this place" onBack={onBack} foot={[{ icon: "bin", word: "Remove", kind: "warn", onClick: () => { setError(null); setAsk("remove"); } }, { icon: "plus", word: "Open a kitchen", kind: "main", onClick: () => go({ k: "details", id: null }) }]}>
        <CardMap bubbles={bubbles} at={{ lat: p.lat, lng: p.lng }} ring label={`People who asked near ${p.name}`} />
        <div className="ks-card" style={{ marginTop: 0 }}><Stats list={[[String(r.askers + r.lookedNotAsked), "People asked"], [bandShort(r.band.chose), "Orders a day"], [formatRupees(p.rentPaise), "Rent"]]} /><p className="as-under">Asked in the last 60 days, inside the ring.</p></div>
        <div className="ks-list">
          {near && <Row sign="hat" title="Nearest kitchen" sub={near} />}
          {r.askers > 0 && <Row sign="bell" title="Waiting for a message" sub={`${r.askers} ${r.askers === 1 ? "person" : "people"} tapped Tell me`} />}
          {tell.people > 0 && <Row sign="bell" tone="y" title="We deliver there now" sub={`${tell.people} ${tell.people === 1 ? "person waits" : "people wait"} for this message`} onClick={() => { setError(null); setAsk("tell"); }} />}
        </div>
      </Inner>
      {ask === "remove" && <AskSheet title={`Remove ${p.name}?`} sub="It leaves this list. What people asked stays." error={error} onClose={() => setAsk(null)} parts={[{ icon: "close", word: "Keep it", onClick: () => setAsk(null) }, { icon: "bin", word: "Remove", kind: "danger", busy, onClick: () => void act(() => removePlace(getClient(), id), () => { void load(); onBack(); }) }]} />}
      {ask === "tell" && <AskSheet title={`We deliver in ${area.trim() || "…"} now`} sub="You asked us to tell you. Goes to ten people a day, the longest wait first." error={error} onClose={() => setAsk(null)} parts={[{ icon: "later", word: "Not now", onClick: () => setAsk(null) }, { icon: "send", word: "Send", kind: area.trim().length > 1 ? "main" : "asleep", off: area.trim().length < 2, busy, onClick: () => void act(() => tellArea(getClient(), tell.pins, area), () => { setAsk(null); void load(); }) }]}><Field label="The place, as people call it" value={area} maxLength={40} onChange={setArea} /></AskSheet>}
    </>
  );
}
