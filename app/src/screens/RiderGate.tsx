// The rider app's door on the Ink v3 boards R1 and R2 (story H11, #194; story A5): sign in, the gate, and while online the location every 10 seconds.
import { reloadPage } from "../lib/back";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { claimInvites, HAS_PASSWORD } from "../lib/admin";
import { getRider, sendLocation, setOnline, shouldSendLocation, type RiderGateState, type RiderRow } from "../lib/rider";
import { ensureSession, getClient, signOutHere, unreachable, whoAmI } from "../lib/supabase";
import { Waiting } from "../ui";
import { Ask, FoodPhoto } from "../ui/Ask";
import { Pair } from "../ui/Pair";
import { StaffDown, StaffTop } from "../ui/Staff";
import { agreePlace, placeAgreed } from "../lib/riderDay";
import { GoogleWelcome } from "./OtpSheet";
import { RiderPlace } from "./RiderPlace";
import { useAlerts } from "../lib/useAlerts";
import { askSet, leftOver, saidLater, sayLater, type PhoneSet } from "../lib/setUpPhone";
import { SetUpPhone } from "./SetUpPhone";

export function RiderGate({ children }: { children: (gate: RiderGateState) => ReactNode }) {
  const [rider, setRider] = useState<RiderRow | null | undefined>(undefined);   // undefined: still loading
  const [uid, setUid] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState(false);   // epic 1953: the claim was refused because the account has a password
  const [anonymous, setAnonymous] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noLocation, setNoLocation] = useState(false);   // story 1497: the phone refused the location while Online; the rider is told, since the customer cannot see him
  const lastSent = useRef<number | null>(null);
  const [agreed, setAgreed] = useState<boolean | null>(null);   // CR-0185: his yes to the place; null while it is read. Without it the phone is never asked
  const [asking, setAsking] = useState(false), [flipping, setFlipping] = useState(false), [email, setEmail] = useState<string | null>(null);
  const alerts = useAlerts("rider", !!rider), [phoneSet, setPhoneSet] = useState<PhoneSet | null>(null);

  useEffect(() => {
    ensureSession().then(async (id) => {
      setUid(id);
      let guest = true;
      try { const me = await whoAmI(getClient()); guest = me.guest; setAnonymous(guest); setEmail(me.email); } catch { /* unknown: treat as not signed in */ }
      let r = await getRider(getClient(), id);
      const claimed = !r && !guest ? await claimInvites(getClient()) : 0;
      setHasPassword(claimed === -1);
      if (claimed > 0) r = await getRider(getClient(), id);   // story 875: an invite the sign-up trigger missed
      if (r) setAgreed(await placeAgreed(getClient()).catch(() => false));
      setRider(r);
    }, (e) => { if (unreachable(e)) { setAnonymous(false); setError("Could not load your rider details. Check your connection."); } setRider(null); })
      .catch(() => { setError("Could not load your rider details. Check your connection."); setRider(null); });
  }, []);

  // While online, the browser reports the position; it is saved at once the first time and then every 10 seconds (the last place again if the phone gives no new one).
  const online = rider?.online === true;
  // Story 1497: a watch that was refused stays dead in the browser. Each time the page comes back to the front (the rider returns from the phone's
  // settings, or from Google Maps) the watch starts again, so an allowed location is picked up with no reload and a place is sent at once.
  const [front, setFront] = useState(0);
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible") setFront((n) => n + 1); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  useEffect(() => {
    if (!online || !agreed || !uid || !("geolocation" in navigator)) return void setNoLocation(false);
    lastSent.current = null;
    const lastPos = { current: null as { lat: number; lng: number } | null };   // story 1686: the newest place the phone gave, sent again when no new one comes
    const send = () => { const q = lastPos.current; if (!q || !shouldSendLocation(lastSent.current, Date.now())) return; lastSent.current = Date.now(); void sendLocation(getClient(), q.lat, q.lng); };
    const watch = navigator.geolocation.watchPosition((p) => {
      setNoLocation(false);
      lastPos.current = { lat: p.coords.latitude, lng: p.coords.longitude };
      send();
    }, (e) => { lastPos.current = null; if (e.code === e.PERMISSION_DENIED) setNoLocation(true); }, { enableHighAccuracy: true, maximumAge: 10_000 });   // any error clears the place (a place sent again must be true); a weak signal or a timeout is not a refusal: no word for those
    const again = setInterval(send, 1_000);   // a 1 s check keeps the gap within a second of 10 s
    return () => { navigator.geolocation.clearWatch(watch); clearInterval(again); };
  }, [online, agreed, uid, front]);
  useEffect(() => { if (online && agreed === false) setAsking(true); }, [online, agreed]);   // he was online before this page existed: it is read now, or he goes offline

  const signOut = async () => { try { await signOutHere(); } catch { /* offline */ } reloadPage(); };
  if (rider === undefined) return <><StaffTop title="Delivery" sub="Loading…" /><Waiting /></>;
  if (!rider && error && !anonymous) return <StaffDown title="Delivery" />;
  if (!rider) return (   // R1 when there is no Google sign-in yet, R2 when the account is not on the rider list
    anonymous ? <GoogleWelcome title="Rider" sub="Your next delivery shows here." food="tray" error={error} /> : (
    <Ask look="staff" label="Not a rider" title="Not a rider yet" sub={hasPassword ? HAS_PASSWORD : "Ask the admin to add this account."} photo={<FoodPhoto food="tray" />}>
      <p className="ks-signed">Signed in as <b>{email ?? "this account"}</b></p>
      <Pair parts={[{ icon: "out", word: "Sign out", onClick: () => void signOut() }, { icon: "retry", word: "Check again", kind: "main", onClick: () => reloadPage() }]} />
    </Ask>
    )
  );
  const turn = async (next: boolean) => {
    if (!uid) return;
    setError(null); setFlipping(true);
    if (await setOnline(getClient(), uid, next)) setRider({ ...rider, online: next });
    else setError(`Could not save. Tap ${next ? "Go online" : "Go offline"} again.`);
    setFlipping(false);
  };
  // CR-0186: in our installed app, before he goes online: what this phone must allow so that no delivery is missed. Later: not again today.
  const mustSetUp = async () => {
    const s = saidLater() ? null : await askSet("rider");
    if (!s || leftOver(s) === 0) return false;
    setPhoneSet(s);
    return true;
  };
  const flip = async () => {
    const next = !rider.online;
    if (next && !agreed) { setAsking(true); return; }
    if (next && (await mustSetUp())) return;
    if (next && alerts.state === "ask") void alerts.turnOn();   // a rider who works must hear of a delivery: the phone asks at the tap that starts his work
    await turn(next);
  };
  const agree = async () => {
    if (!(await agreePlace(getClient()).catch(() => false))) return false;
    setAgreed(true); setAsking(false);
    if (alerts.state === "ask") void alerts.turnOn();
    if (!rider.online && !(await mustSetUp())) await turn(true);
    return true;
  };
  return (
    <>
      {children({ name: rider.name, phone: rider.phone ?? null, online, noPlace: noLocation, flipping, error, flip, signOut })}
      {phoneSet && <SetUpPhone app="rider" first={phoneSet} onLater={() => { sayLater(); setPhoneSet(null); }} onGo={() => { setPhoneSet(null); if (alerts.state === "ask") void alerts.turnOn(); void turn(true); }} />}
      {asking && <RiderPlace onAgree={agree} onNo={() => { setAsking(false); if (rider.online) void turn(false); }} />}
    </>
  );
}
