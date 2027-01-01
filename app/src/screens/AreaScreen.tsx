// The first question of the customer app (CUSTOMER-008): where does the food go? The customer's own address, never the kitchen's.
// CR-0081 (owner, 24 Dec 2026), menu first: one tap on Use my location, or a search result, opens the menu at that point. The map and the house line come on the bill.
// The phone not giving its place says why in one line above the bar (bug 1526, CR-0149): blocked, so Search is the filled half and Use my location sleeps; no internet, or
// no kitchens read, so the same tap is tried again. While the phone or the kitchen is looked for the rider rides on over the photo and the menu follows.
import { useEffect, useRef, useState } from "react";
import { blockedNow, currentPlace, locWhy, type LocWhy, type Phone } from "../lib/locate";
import { Ask, FoodPhoto, Ride } from "../ui/Ask";
import { Pair } from "../ui/Pair";

type Props = { busy: boolean; error: string | null; onRetry?: () => void;   // error: the kitchen of the place could not be read; onRetry does the same again. Without it the tap looks for the phone
  onHere: (at: Phone) => void; onSearch: () => void;   // onHere: the menu opens at the phone's place, not confirmed yet
  finding?: { leaving: boolean; onLeft: () => void; onRetry?: () => void };   // the kitchen of the place is being found. leaving: it was found, the rider rides out, then onLeft. CR-0034: onRetry reads the kitchens again after a stall
};
const NO_NET = "No internet. Connect and tap again.";
const STALL_MS = 4000;
/** One line for each cause (CR-0149). Blocked stays blocked until the phone's settings change, so Search is the way on. */
const lineOf = (why: LocWhy): { text: string; blocked: boolean } =>
  why === "denied" || why === "still" ? { text: "Location is blocked in your phone. Search works.", blocked: true }
  : why === "off" || why === "switchOff" ? { text: "Location is off in your phone. Search works.", blocked: false }
  : { text: "Could not find you. Tap again, or search.", blocked: false };   // also after one No, or a question that was closed: the phone can still ask, so the same tap works

export function AreaScreen({ busy, error, onRetry, onHere, onSearch, finding }: Props) {
  const [locating, setLocating] = useState(false);
  const [why, setWhy] = useState<LocWhy | "net" | null>(null);
  const leaving = !!finding?.leaving;
  const [stalled, setStalled] = useState(false);   // CR-0034: a kitchen that does not answer in 4 s says so and offers Try again. The read keeps running
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!finding || leaving) return void setStalled(false);
    const t = setTimeout(() => setStalled(true), STALL_MS);
    return () => clearTimeout(t);
  }, [!!finding, leaving, tries]);   // eslint-disable-line react-hooks/exhaustive-deps
  const onLeft = useRef(finding?.onLeft);
  onLeft.current = finding?.onLeft;   // the latest callback, so the timer starts once per ride out
  useEffect(() => {   // the menu shows when the 0.8 s ride out ends; with reduce motion at once
    if (!leaving) return;
    const t = setTimeout(() => onLeft.current?.(), window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 800);
    return () => clearTimeout(t);
  }, [leaving]);

  async function useLocation() {
    if (navigator.onLine === false) return setWhy("net");
    setLocating(true);
    setWhy(null);
    try { onHere(await currentPlace()); } catch (e) { setWhy((w) => locWhy(e, w === "net" ? null : w)); } finally { setLocating(false); }
  }

  // Blocked, then allowed in the phone's settings: back in the app the button is awake again, with no tap needed to find out.
  useEffect(() => {
    if (why !== "denied" && why !== "still") return;
    const back = () => { if (document.visibilityState === "visible") void blockedNow().then((yes) => { if (!yes) setWhy(null); }); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [why]);

  const photo = <FoodPhoto food="dal" deep shade="linear-gradient(to bottom, rgba(10,12,10,.45), rgba(10,12,10,.12) 45%, rgba(10,12,10,0) 60%)"><Ride how={leaving ? "out" : finding ? "on" : "in"} /></FoodPhoto>;
  if (finding) return (
    <Ask label="Your address" title="Finding your kitchen" sub={stalled ? "This is taking longer than usual." : "The menu opens in a moment."} photo={photo} busy>
      {stalled ? <><p role="status" className="ui-ask-line">Check your network, then try again.</p><button type="button" className="ui-btn big" onClick={() => { setStalled(false); setTries((n) => n + 1); finding.onRetry?.(); }}>Try again</button></> : <div className="ui-ask-room" />}
    </Ask>
  );
  const told = why === null ? null : why === "net" ? { text: NO_NET, blocked: false } : lineOf(why);
  const line = error ?? told?.text ?? null, blocked = !error && !!told?.blocked;
  const working = locating || busy;
  return (
    <Ask label="Your address" title={working ? "Finding you" : "Where does the food go?"} sub="We use it only to find your address and the kitchen near you." photo={photo} busy={working}>
      {line && !working && <p role={error ? "alert" : "status"} className="ui-ask-line">{line}</p>}
      <Pair label="Your address" parts={[{ icon: "find", word: "Search", say: "Search for my address", kind: blocked ? "main" : undefined, onClick: onSearch },
        { icon: "here", word: "Use my location", say: "Use my current location", kind: "main", busy: working, off: blocked, onClick: () => (error && onRetry ? onRetry() : void useLocation()) }]} />
    </Ask>
  );
}
