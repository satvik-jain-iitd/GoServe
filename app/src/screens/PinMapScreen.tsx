// Story #1037 (boards C6-PinMap, C9-EditOnMap later): the one full-screen map for every location pick. A plain DOM pin sits at the centre of the map box and the map moves under it
// (never a Leaflet marker). 400 ms after it stops the words (Ola through lib/locate, OpenStreetMap as the fallback) and the served strip follow the centre. No zoom control (pinch and double tap
// only), no inline map anywhere. The phone's place is a brown dot only when location is already allowed; this screen never asks for it by itself.
import { useEffect, useRef, useState } from "react";
import { useBackCloses } from "../lib/back";
import { renderToStaticMarkup } from "react-dom/server";
import { JoinedBar } from "../ui";
import { Icon } from "../ui/icons";
import { Go, Pair } from "../ui/Pair";
import { fetchKitchens } from "../lib/area";
import { getClient } from "../lib/supabase";
import type { Map as LMap, Marker } from "leaflet";
import { tooRough } from "../lib/geo";
import { currentPlace, followPhone, locLine, locWhy, findAddress, type Looked, type Place } from "../lib/locate";
import { isPin } from "../lib/area";
import { addressText, boxOf, cardWords, serveAt, stripsFor, type Serve, type Strip } from "../lib/pinMap";
import { metres, tileUrl } from "../lib/riderMap";

const TILES = tileUrl(import.meta.env.VITE_MAP_TILES);
const CLOSE_ENOUGH = 16;   // the lowest zoom at which one building can be told from the next
const SETTLE_MS = 400;
const LOOKUP_MS = 6000;   // story 1393: a lookup that never answers ends here; the place-only answer then stands
// Story 1426: a lookup or serve call that never answers counts as no answer after LOOKUP_MS.
const limit = <T,>(p: Promise<T>): Promise<T | null> => Promise.race([p, new Promise<null>((ok) => setTimeout(() => ok(null), LOOKUP_MS))]);
const OSM = "https://www.openstreetmap.org/copyright";
const I = (d: React.ReactNode, w = 22) => <svg aria-hidden="true" width={w} height={w} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const PIN_PATH = <><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></>;

export type PinPick = { at: Place; words: Looked | null; served: boolean | null };
export type Saved = { pin: string; address: string; label: string; from: Place; house: string; landmark: string; area: string; pinTyped: boolean };   // story 1530: area and pinTyped say which words the customer typed himself   // story 1421: the box and the landmark, whole   // story 1038: what the details step hands to the save
type Props = {
  center: Place; zoom?: number; kicker?: string; confirmLabel: string;
  follow?: boolean;   // story 1502: this open did not start from a place the person chose, so the map moves once to the phone's place when it comes (only when location is already allowed)
  guessed?: boolean;   // story 1994: the start is only a guess (a kitchen's point, the city centre). Confirm is off until the person moves the map, or the phone's place comes
  onInvite?: (far: { at: Place; pin: string; address: string }) => Promise<string | null>;   // story #1128 (board C6d): a pin no kitchen reaches. The button reads Invite the founders here; it saves the ask and opens the founder note. Answers an error in words, or null; not used when editing
  kitchensNear?: () => Promise<{ lat: number | null; lng: number | null; synthetic?: boolean }[]>;   // story #1138 (board C6e): the GoServe kitchens drawn on the map; tests give their own
  edit?: { label: string; address: string };   // story #1051 (board C9): the saved row being changed; the details open filled with it
  kitchen?: { pins: string[] };   // story #1052 (board A12): a kitchen's place. No serviceability, no details step: Confirm hands the point back. "Inside <pin>" when the words are in one of its pin codes
  onPoint?: (p: { at: Place; words: Looked | null }) => void;
  recent?: boolean;   // story 1530: the place came from search, so Confirm makes a recent, not a saved address: the details ask no name
  onBack: () => void; onSearch: (at: Place, guess: boolean) => void; onSave: (a: Saved) => void | string | null | Promise<string | null | void>;   // answers words when it could not be saved: the sheet stays, with every field as it is. story 1530 (board LF14): one search. The bar opens the Deliver to search; `at` is where the pin is, so Back shows the map as it was
  lookup?: (p: Place) => Promise<Looked | null>; serve?: (p: Place, pin: string | null) => Promise<Serve | null>;
};

export function PinMapScreen({ center, zoom = 17, follow, guessed, kicker, confirmLabel, edit, kitchen, onInvite, kitchensNear = async () => await fetchKitchens(getClient()), onPoint, recent, onBack, onSearch, onSave, lookup = (p) => findAddress(p.lat, p.lng), serve = (p, pin) => (kitchen ? Promise.resolve(null) : serveAt(p, undefined, pin)) }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef<{ map: LMap; L: typeof import("leaflet"); dot: Marker | null } | null>(null);
  const [point, setPoint] = useState<Place>(center);
  const [words, setWords] = useState<Looked | null>(null);
  const [failed, setFailed] = useState(false);
  const [served, setServed] = useState<Serve | null>(null);
  const [wide, setWide] = useState(false);
  const [noAnswer, setNoAnswer] = useState(false);   // story 1426 (board PE1): the serve check for the place under the pin gave no answer
  const [busy, setBusy] = useState(true);
  const [here, setHere] = useState<Place | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  useBackCloses(true, onBack);   // story 1415: the phone's Back closes the map
  // Story 1392: how far the pin's point sits above the middle of the map (0 on a tall screen and on the details step). The map stays full height,
  // behind the whole card; the place is read at the pin and a place is shown at the pin, not at the middle.
  const lift = useRef(0);
  const liftNow = () => (root.current?.dataset.step === "pin" ? lift.current : 0);
  const pinAt = (map: LMap) => {
    const k = liftNow();
    if (!k) return map.getCenter();
    const size = map.getSize();
    return map.containerPointToLatLng([size.x / 2, size.y / 2 - k]);
  };
  const show = (map: LMap, at: { lat: number; lng: number }, z: number) => {
    const k = liftNow();
    map.setView(k ? map.unproject(map.project([at.lat, at.lng], z).add([0, k]), z) : [at.lat, at.lng], z, { animate: false });
  };
  const [pick, setPick] = useState<PinPick | null>(null);
  const draft = useRef<Draft | null>(null);   // story 1421 (board ED2): what was typed on the sheet, kept across Change and back   // story #1038: set when Confirm is tapped; the details sheet shows over the same map
  const ask = useRef(0);
  const placeOnly = useRef<Serve | null>(null);   // our own answer for the place alone, kept for Confirm
  const looked = useRef<{ at: Place; words: Looked | null; serve: Serve | null } | null>(null);   // story 1500: what the one lookup at this place gave
  const [finding, setFinding] = useState(false);
  const quiet = useRef(false);
  const movedBusy = useRef(false);   // story 1640: set on every hand movestart (it sets busy); releaseMoved clears busy only when this is set, so a settle's own busy is never cleared by a move
  // story 1640: a hand move's busy is released only by the move's own early returns, and only when movestart set it.
  const settling = useRef(false);   // story 1640: a settle timer is out; its own end owns busy, so a move's release must not clear it
  const releaseMoved = () => { if (movedBusy.current) { movedBusy.current = false; if (!settling.current) setBusy(false); } };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fns = useRef({ lookup, serve });
  fns.current = { lookup, serve };

  // Story 1389 (board PH1): the hint shows until this person moves the map once on this phone. Moves the app makes (centring, Current Location, a search pick) do not count.
  const [cramped, setCramped] = useState(false);
  const [moved, setMoved] = useState(() => { try { return localStorage.getItem("gs-pin-moved") === "1"; } catch { return false; } });
  const touched = useRef(false);   // story 1502: this person moved the map, or chose a place, on this open; the map is never pulled to the phone after that
  const [guess, setGuess] = useState(!!guessed);   // story 1994: the pin is still on the guessed start
  const byHand = () => { touched.current = true; setGuess(false); setMoved(true); try { localStorage.setItem("gs-pin-moved", "1"); } catch { /* blocked: it shows again next time */ } };
  const settled = useRef<Place | null>(null);
  // Story 1500 (way B): a rest costs no address lookup. Only our own answer for the place is asked; a yes shows at once, a no or no answer stays neutral
  // (story 1393: the server decides by pin code, so a place-only no can be false). The address is looked up once, on Confirm (confirm below).
  const settle = (p: Place) => {
    // Story 1393: a screen size change moves the map but not the place under the pin. Same place (under a metre): nothing is asked again, so no flash.
    if (settled.current && metres(settled.current.lat, settled.current.lng, p.lat, p.lng) < 1) { releaseMoved(); return; }
    settled.current = p;
    const mine = ++ask.current;   // a newer rest takes over, also from a lookup that is still out
    looked.current = null;
    setPoint(p);
    setWords(null); setFailed(false); setServed(null); setFinding(false);   // story 1462: never the old place's name
    movedBusy.current = false;   // story 1640: the settle timer owns busy from here
    setBusy(true);
    if (timer.current) clearTimeout(timer.current);
    settling.current = true;
    timer.current = setTimeout(async () => {
      const s0 = await limit(fns.current.serve(p, null)).catch(() => null);
      if (mine !== ask.current) return;
      placeOnly.current = s0;
      if (s0?.serviceable) setServed(s0);
      setNoAnswer(!s0 && !kitchen);
      if (!s0) settled.current = null;   // story 1426 (board PE1): no answer at all: Try again instead of Confirm. A no stays neutral until the lookup
      settling.current = false;
      if (!movedBusy.current) setBusy(false);   // story 2033: a hand move that started after this rest still owns busy; its own moveend frees it
    }, SETTLE_MS);
  };
  // Confirm, Save location and Edit's first open: the one lookup for the pin's exact point, then the answer with the postal code it read.
  const confirm = async () => {
    const p = point;
    if (looked.current) {   // story 1500: this place was looked up already (Change and back, or the no state): no second lookup
      if (onPoint) return onPoint({ at: p, words: looked.current.words });
      return setPick({ at: p, words: looked.current.words, served: looked.current.serve ? looked.current.serve.serviceable : null });
    }
    const mine = ++ask.current;
    setNoAnswer(false); setFinding(true);
    const w = await limit(fns.current.lookup(p).catch(() => null));
    const s0 = placeOnly.current;
    // story #1102: the pin the lookup read goes with the place; no pin read: the place-only answer stands. Story 1426: a failed pin answer falls back only to a place-only yes.
    const s = w?.pin ? ((await limit(fns.current.serve(p, w.pin)).catch(() => null)) ?? (s0?.serviceable ? s0 : null)) : s0;
    if (mine !== ask.current) return;   // the pin moved while the lookup was out
    setFinding(false);
    setWords(w); setFailed(!w); setServed(s);
    if (onPoint) { looked.current = { at: p, words: w, serve: s }; return onPoint({ at: p, words: w }); }
    if (!s) { settled.current = null; return setNoAnswer(true); }   // story 1426: never another place's answer; Try again asks again
    looked.current = { at: p, words: w, serve: s };
    if (!s.serviceable && !edit && onInvite && w?.pin && isPin(w.pin)) return;   // board C6d: the card now says the no and offers the invite
    setPick({ at: p, words: w, served: s.serviceable });
  };
  const settleRef = useRef(settle);
  settleRef.current = settle;

  // Story #1138 (board C6e): each GoServe kitchen with a place is drawn as the #937 plate with its tag. Not interactive. Where its art would touch the pin it is taken off the map,
  // and where its tag would run under the pin or the card the tag is hidden, so the pin and the card are never covered.
  const drawKitchens = (L: typeof import("leaflet"), map: LMap, list: { lat: number | null; lng: number | null; synthetic?: boolean }[]) => {
    const html = renderToStaticMarkup(<span className="gs-kitchen-in"><img src="/brand/kitchen-mark.webp" width={44} height={44} alt="" /><span className="gs-kitchen-tag">GoServe Kitchen</span></span>);
    const marks = list.filter((k): k is { lat: number; lng: number; synthetic?: boolean } => typeof k.lat === "number" && typeof k.lng === "number" && !k.synthetic)
      .map((k) => L.marker([k.lat, k.lng], { interactive: false, keyboard: false, zIndexOffset: -500, icon: L.divIcon({ className: "gs-kitchen-mark", iconSize: [0, 0], html }) }));
    const hits = (a: DOMRect, b: DOMRect) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const place = () => {
      const avoid = [".ui-pinmap-pin", ".ui-pinmap-card", ".ui-pinmap-top"].map((q) => root.current?.querySelector(q)?.getBoundingClientRect()).filter((r): r is DOMRect => !!r);
      for (const m of marks) {
        if (!map.getBounds().pad(0.2).contains(m.getLatLng())) { if (map.hasLayer(m)) m.remove(); continue; }
        if (!map.hasLayer(m)) m.addTo(map);
        const el = m.getElement();
        const art = el?.querySelector("img")?.getBoundingClientRect(), tag = el?.querySelector(".gs-kitchen-tag")?.getBoundingClientRect();
        if (art && avoid.some((r) => hits(art, r))) { m.remove(); continue; }   // never under the pin or the card
        if (tag) el?.classList.toggle("no-tag", avoid.some((r) => hits(tag, r)));
      }
    };
    map.on("moveend zoomend resize", place);
    place();
  };

  useEffect(() => {
    let gone = false;
    let stop = () => {};
    void Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]).then(([L]) => {
      if (gone || !box.current) return;
      const map = L.map(box.current, { zoomControl: false, attributionControl: false, scrollWheelZoom: false, boxZoom: false, keyboard: false }).setView([center.lat, center.lng], zoom, { animate: false });
      if (TILES) L.tileLayer(TILES, { maxZoom: 19 }).addTo(map);
      map.on("movestart", () => { if (!quiet.current && root.current?.dataset.step !== "details") { movedBusy.current = true; setBusy(true); } });   // story 1640: a hand move disables Confirm until it rests
      map.on("moveend", () => {
        if (quiet.current || root.current?.dataset.step === "details") { releaseMoved(); return; }   // story 1500: the map is still behind the sheet; its re-centring is not a new place
        const c = pinAt(map), was = looked.current?.at;
        // Story 1500: when the sheet closes the confirmed place is put back under the pin, a pixel or two off. That is the same place: no new ask, no second lookup.
        if (was && map.latLngToContainerPoint([was.lat, was.lng]).distanceTo(map.latLngToContainerPoint(c)) < 3) { releaseMoved(); return; }
        settleRef.current({ lat: c.lat, lng: c.lng });
      });
      const near = () => setWide(!kitchen && map.getZoom() < CLOSE_ENOUGH);   // CR-0069: from far away nobody can point at a building
      map.on("zoomend", near); near();
      map.on("dragstart dblclick", byHand);   // story 1389: a drag or a double tap by the person
      box.current.addEventListener("touchstart", (e) => { if (e.touches.length > 1) byHand(); }, { passive: true });   // a pinch
      live.current = { map, L, dot: null };
      if (liftNow()) show(map, center, zoom);   // 1392: a short screen measured before the map came: put the start place under the pin
      if (!kitchen) void kitchensNear().then((list) => drawKitchens(L, map, list), () => undefined);   // story #1138: not on the kitchen admin's own pin screen
      settleRef.current(center);
      stop = followPhone((p) => {   // only when already allowed: this screen never asks
        const at = { lat: p.lat, lng: p.lng };
        setHere(at);
        const m = live.current;
        if (!m) return;
        if (!m.dot) m.dot = m.L.marker([at.lat, at.lng], { interactive: false, keyboard: false, icon: m.L.divIcon({ className: "gs-here-dot", iconSize: [26, 26], iconAnchor: [13, 13], html: "<i></i>" }) }).addTo(m.map);
        else m.dot.setLatLng([at.lat, at.lng]);
        if (follow && !touched.current && root.current?.dataset.step === "pin" && !tooRough(p.accuracy)) {   // story 1502: once, and never after the person moved the map
          touched.current = true;
          setGuess(false);   // story 1994: the phone's own place, not a guess
          const c = pinAt(m.map);
          if (metres(at.lat, at.lng, c.lat, c.lng) > 30) show(m.map, at, 17);   // already there (the start was the phone's place): no move, so no second lookup
        }
      });
    });
    return () => {
      gone = true;
      if (timer.current) clearTimeout(timer.current);
      stop();
      live.current?.map.remove(); live.current = null;
    };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const held = useRef<Place | null>(null);   // the confirmed pin while the details sheet is open
  useEffect(() => {   // the map stays behind the sheet, still, and shrinks to the part above it so the pin stays in view
    if (pick) touched.current = true;   // story 1502: a confirmed place is the person's choice; after Change the map is not pulled to the phone
    const m = live.current;
    if (!m) return;
    const h = m.map;
    for (const x of [h.dragging, h.touchZoom, h.doubleClickZoom]) (pick ? x.disable() : x.enable());
    const c = pick ? pick.at : held.current;   // bug #1203: on Change the map box grows back; without this the centre, and so the pin, slid about 260 m
    held.current = pick ? pick.at : null;
    quiet.current = true;   // story 1500: the box changes size before the place is put back; that first move is not a place
    h.invalidateSize({ pan: false });
    quiet.current = false;
    if (c) show(h, c, h.getZoom());
  }, [pick]);

  const toPhone = async () => {
    touched.current = true;   // story 1502: Current Location is the person's own move; the follow ends
    setNote(null);
    try {
      const p = await currentPlace();
      const m = live.current?.map;
      if (m) show(m, p, 17);
      setGuess(false);
    } catch (e) {
      setNote(locLine(locWhy(e), "move the map to your place"));   // bug 1526: the true line for the cause, not "allow location" for all three
    }
  };

  const name = cardWords(words?.address ?? null);
  const was = edit ? boxOf(edit, words?.address ?? "") : null;   // board C9: Editing shows the saved box and landmark in front of the words of the pin
  const editLine = was ? [was.house, was.landmark ? `near ${was.landmark}` : ""].filter(Boolean).join(", ") : "";
  // story #1128 (board C6d): a pin no kitchen reaches, read as a valid pin. The main button invites the founders instead of confirming.
  const far = !edit && !kitchen && onInvite && served?.serviceable === false && words?.pin && isPin(words.pin) ? { at: point, pin: words.pin, address: words.address } : null;
  const [sending, setSending] = useState(false);
  const opened = useRef(false);
  useEffect(() => {   // story 1421 (board ED1): Edit opens the filled sheet; the map's own step shows only on Change. Story 1500: this is the saved place's one lookup
    if (!edit || opened.current || busy) return;
    opened.current = true;
    void confirm();
  }, [busy]);   // once, when the saved pin has rested
  const invite = async (f: NonNullable<typeof far>) => {
    setNote(null); setSending(true);
    const err = await onInvite!(f).catch(() => "Could not set that up. Try again.");
    setSending(false);
    if (err) setNote(err);
  };
  // Story 1392 (board A1p): on a short screen the pin rises so the Current Location button never covers it. The map stays behind the whole card;
  // the place is read at the pin (pinAt) and shown at the pin (show). A tall screen keeps the pin in the middle.
  useEffect(() => {
    const r = root.current, c = card.current;
    if (pick || !r || !c || typeof ResizeObserver === "undefined") return;
    const fit = () => {
      const here = c.querySelector(".ui-pinmap-here")?.getBoundingClientRect();
      if (!here) return;
      const h = r.clientHeight;
      const room = here.top - r.getBoundingClientRect().top - 38;   // the pin box ends 30 px below its point, then an 8 px gap
      const k = Math.max(0, Math.round(h / 2 - room));
      if (k !== lift.current) {
        const map = live.current?.map, at = map ? pinAt(map) : null;   // read with the old lift, before it changes
        lift.current = k;
        r.style.setProperty("--pin-y", `calc(50% - ${k}px)`);
        if (map && at) { quiet.current = true; show(map, at, map.getZoom()); quiet.current = false; }   // story 1500: the same place under a pin that moved up or down: nothing is asked
      }
      // Story 1389: on a very short screen (320 x 568) the bubble would sit under the top row; with no room it is not shown.
      const tip = r.querySelector(".ui-pinmap-hint")?.getBoundingClientRect(), top = r.querySelector(".ui-pinmap-top")?.getBoundingClientRect();
      setCramped(!!tip && !!top && tip.top < top.bottom + 8);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(r);
    ro.observe(c);
    fit();
    return () => ro.disconnect();
  }, [pick]);
  // CR-0036 (review 11 Dec): the strip is there from the first frame. While the place is checked (the map opening, moving or resting before the answer) it says so;
  // then the answer takes its place, so nothing above the button appears, vanishes or jumps. A place-only no stays neutral as before (story 1393).
  const checking = busy && !noAnswer && !finding;
  const unsure = noAnswer && !kitchen;
  const strips: Strip[] = kitchen ? (words?.pin && kitchen.pins.includes(words.pin) ? [{ kind: "ready", text: `Inside ${words.pin}` }] : []) : wide ? [{ kind: "warn", text: "Zoom in to set the pin on your building" }] : far || unsure ? [] : checking ? [{ kind: "check", text: "Checking this place…" }] : stripsFor({ serve: served, here, pin: point });
  return (
    <section ref={root} className="ui-pinmap" role="region" aria-label="Pin map" data-step={pick ? "details" : "pin"}>
      <div ref={box} className="ui-pinmap-map" role="application" aria-label="Map" />
      <span className="ui-pinmap-pin" data-testid="map-pin" aria-hidden="true">
        <svg viewBox="177 354 60 80"><circle cx="207" cy="400" r="30" fill="var(--md-primary)" opacity="0.14" /><ellipse cx="207" cy="404" rx="7" ry="3" fill="var(--md-on-surface)" opacity="0.3" />
          <path d="M207 360 c-9 0 -15 7 -15 15 c0 11 15 29 15 29 s15 -18 15 -29 c0 -8 -6 -15 -15 -15z" fill="var(--md-primary)" /><circle cx="207" cy="375" r="5" fill="#ffffff" /></svg></span>
      {(!moved || guess || wide) && !kitchen && !pick && <p role={cramped ? undefined : "status"} aria-hidden={cramped || undefined} className={cramped ? "ui-pinmap-hint cramped" : "ui-pinmap-hint"}>{wide ? "Zoom in to set the pin" : "Move the map to set the pin"}</p>}   {/* story 1389, board PH1 */}
      <div className="ui-pinmap-top">
        <button type="button" className="ui-pinmap-back" aria-label="Back" onClick={onBack}><Icon name="prev" /></button>
        {!kitchen && <button type="button" className="ui-pinmap-search" aria-label="Search an area or address" onClick={() => onSearch(point, guess)}>{I(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>, 20)}<span>Search an area or address</span></button>}
      </div>
      {!pick && <div ref={card} className="ui-pinmap-card">
        <button type="button" className="ui-pinmap-here" onClick={() => void toPhone()}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg><span>Current Location</span></button>
        {kicker && <span className="mono ui-pinmap-kicker">{kicker}</span>}
        <div className="ui-pinmap-place"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.6" fill="#ffffff" /></svg><span className="ui-pinmap-name">{far ? cardWords(null).name : name.name}</span></div>   {/* where we do not reach, the card keeps its height and its words (board S009) */}
        {!far && (kitchen ? words?.address : editLine ? `${editLine} · ${name.rest}`.replace(/ · $/, "") : name.rest) && <span className="ui-pinmap-addr">{kitchen ? words?.address : editLine ? `${editLine} · ${name.rest}`.replace(/ · $/, "") : name.rest}</span>}   {/* board A12 repeats the whole address under the name */}
        {failed && <span className="ui-pinmap-addr ui-pinmap-quiet">Could not read the address, the pin still counts</span>}
        {note && <span role="alert" className="ui-pinmap-addr ui-pinmap-quiet">{note}</span>}
        {strips.map((s) => <span key={s.kind} role="status" className={`ui-pinmap-strip ${s.kind}`}>{s.text}</span>)}
        {(far || unsure) && !wide && <span role="status" className="ui-pinmap-strip warn">{far ? "We don't reach here yet" : "We could not check this place. Try again."}</span>}   {/* CR-0149: yellow is a note; the button under it is the way on */}
        {unsure && !wide ? <Go icon="retry" busy={busy} onClick={() => { settled.current = null; settle(point); }}>Try again</Go>
          : far && !wide ? <Pair label="This place" parts={[{ icon: "bell", word: "Tell me", say: "Tell me when you come here", busy: sending, onClick: () => void invite(far) }, { icon: "check", word: "Confirm", off: true, kind: "main" }]} />
          : <Go off={busy || guess || wide} busy={finding} onClick={() => void confirm()}>{confirmLabel}</Go>}
        <Credit ola={words?.from === "ola"} />
      </div>}
      {pick && <Credit onMap ola={pick.words?.from === "ola"} />}   {/* story 2029: since #1500 Ola's words show on the sheet, so their credit sits on the map just above it (Ola Platform Terms section 15); the sheet keeps its height */}
      {pick && <DetailsSheet pick={pick} edit={edit} recent={recent && !edit} draft={draft.current} onDraft={(d) => { draft.current = d; }} onChange={() => setPick(null)} onSave={onSave} onHeight={(h) => { root.current?.style.setProperty("--sheet-h", `${h}px`); live.current?.map.invalidateSize({ pan: false }); const c = pick.at; live.current?.map.setView([c.lat, c.lng], live.current.map.getZoom(), { animate: false }); }} />}
    </section>
  );
}

const CHIPS = ["Home", "Office", "Other"] as const;
// Story #1038 (board C7-PinDetails): the words the rider needs, and the save. The pin's exact place is the one the map rested on.
type Draft = { house: string; landmark: string; chip: (typeof CHIPS)[number]; custom: string };
// The map's credit line: under the card, and on the map just above the details sheet. Ola's name shows only when the words on screen came from Ola.
function Credit({ ola, onMap }: { ola: boolean; onMap?: boolean }) {
  return <span className={`mono ui-pinmap-credit${onMap ? " on-map" : ""}`}>{ola && <><a href={OSM} target="_blank" rel="noopener noreferrer">Ola Maps</a> · </>}<a href={OSM} target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></span>;
}

function DetailsSheet({ pick, edit, recent, draft, onDraft, onChange, onSave, onHeight }: { pick: PinPick; recent?: boolean; edit?: { label: string; address: string; house?: string | null; landmark?: string | null }; draft: Draft | null; onDraft: (d: Draft) => void; onChange: () => void; onSave: (a: Saved) => void | string | null | Promise<string | null | void>; onHeight: (h: number) => void }) {
  const el = useRef<HTMLElement>(null);
  const tell = useRef(onHeight);
  tell.current = onHeight;
  useEffect(() => {   // the map above keeps exactly the part the sheet leaves free
    const e = el.current;
    if (!e || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => tell.current(e.getBoundingClientRect().height));
    ro.observe(e);
    return () => ro.disconnect();
  }, []);
  const was = edit ? boxOf(edit, pick.words?.address ?? "") : { house: "", landmark: "" };
  const houseIn = useRef<HTMLInputElement>(null), areaIn = useRef<HTMLInputElement>(null);
  useEffect(() => { ((pick.words?.address ?? "").trim() === "" ? areaIn : houseIn).current?.focus({ preventScroll: true }); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // CR-0039 (review 11 Dec): the cursor waits in the house field when the sheet opens, as on the sign-in steps (CR-0017). With the address not read, the area field comes first and gets it.
  const known = edit ? (CHIPS as readonly string[]).includes(edit.label) && edit.label !== "Other" : true;
  const [house, setHouse] = useState(draft?.house ?? was.house);
  const [landmark, setLandmark] = useState(draft?.landmark ?? was.landmark);
  const [chip, setChip] = useState<(typeof CHIPS)[number]>(draft?.chip ?? (edit && known ? (edit.label as (typeof CHIPS)[number]) : edit ? "Other" : "Home"));
  const [custom, setCustom] = useState(draft?.custom ?? (edit && !known ? edit.label : ""));
  useEffect(() => onDraft({ house, landmark, chip, custom }), [house, landmark, chip, custom]);   // onDraft only writes a ref: no render
  const [area, setArea] = useState("");
  const [pinText, setPinText] = useState("");
  const found = (pick.words?.address ?? "").trim();
  const needArea = found === "";
  const needPin = !isPin(pick.words?.pin ?? "");
  const name = cardWords(found || null);
  const label = chip === "Other" ? custom.trim() : chip;
  const pin = needPin ? pinText.trim() : pick.words?.pin ?? "";
  const ready = house.trim().length >= 1 && (recent || (label.length >= 1 && label.length <= 30)) && (!needArea || area.trim().length >= 2) && isPin(pin);   // Save stays asleep until it can work
  const [saving, setSaving] = useState(false);   // CR-0095: Save address shows the moving line until the address is kept
  const [fault, setFault] = useState<string | null>(null);
  const save = async () => { if (!ready || saving) return; setSaving(true); setFault(null); const no = await onSave({ pin, address: addressText(house, landmark, needArea ? area : found), label, from: pick.at, house: house.trim(), landmark: landmark.trim(), area: needArea ? area.trim() : "", pinTyped: needPin }); setSaving(false); setFault(no || null); };
  // CR-0070: the keyboard walks him through. Its key reads Next and Done, so the page moves the cursor itself; no spell-check, no correcting, a capital on each word.
  const landIn = useRef<HTMLInputElement>(null);
  const words = { autoCapitalize: "words", autoCorrect: "off", spellCheck: false, autoComplete: "off" } as const;
  const onKey = (go: () => void) => (e: React.KeyboardEvent) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } };
  return (
    <section ref={el} className="ui-pinmap-details" role="dialog" aria-label={edit ? "Edit address" : "Address details"}>
      <div className="ui-sheet-head ui-pinmap-details-head"><h2>{edit ? "Edit address" : "Address details"}</h2></div>   {/* 1404 (owner, 13 Nov): no step count on the sheet, on either way in */}
      <div className="ui-pinmap-where">{I(PIN_PATH, 22)}<span className="ui-pinmap-where-words"><b>{name.name}</b>{name.rest && <span>{name.rest}</span>}</span><button type="button" className="ui-pinmap-change" onClick={onChange}>Change</button></div>
      {needArea && <div className="ui-field"><label htmlFor="pd-area">Area or street</label><input id="pd-area" ref={areaIn} className="ui-eg" type="text" maxLength={200} value={area} onChange={(e) => setArea(e.target.value)} /></div>}
      {needPin && <div className="ui-field"><label htmlFor="pd-pin">Pin code</label><input id="pd-pin" className="mono-input ui-eg" type="tel" inputMode="numeric" maxLength={6} placeholder="e.g. 123456" value={pinText} onChange={(e) => setPinText(e.target.value.replace(/\D/g, ""))} /></div>}
      <div className="ui-field"><label htmlFor="pd-house">House, street, colony, ward</label><input id="pd-house" ref={houseIn} className="ui-eg" type="text" {...words} enterKeyHint="next" onKeyDown={onKey(() => landIn.current?.focus())} placeholder="e.g. Flat 4, Green Park" maxLength={120} value={house} onChange={(e) => setHouse(e.target.value)} /></div>
      <div className="ui-field"><label htmlFor="pd-landmark">Landmark (optional)</label><input id="pd-landmark" ref={landIn} className="ui-eg" type="text" {...words} enterKeyHint="done" onKeyDown={onKey(() => landIn.current?.blur())} placeholder="e.g. near the park gate" maxLength={120} value={landmark} onChange={(e) => setLandmark(e.target.value)} /></div>
      {!recent && <div className="ui-pinmap-saveas"><span className="mono ui-pinmap-kicker">Save as</span>
        <JoinedBar label="Save as" options={CHIPS} value={chip} onPick={setChip} /></div>}
      {!recent && chip === "Other" && <div className="ui-field"><label htmlFor="pd-name">Name this place</label><input id="pd-name" className="ui-eg" type="text" maxLength={30} value={custom} onChange={(e) => setCustom(e.target.value)} /></div>}
      {/* CR-0043 (owner, 11 Dec): no "what is missing" line (story 1170's lines removed as redundant); Save sleeps until it can work, and the sheet keeps one height */}
      {fault && <p role="alert" className="ui-ask-line">{fault}</p>}
      <Go off={!ready} busy={saving} onClick={() => void save()}>{edit ? "Save changes" : recent ? "Deliver here" : "Save address"}</Go>
    </section>
  );
}
