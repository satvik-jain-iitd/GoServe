// The rider app's door on the Ink v3 boards R1 and R2 (story H11, #194; story A5): sign in, the gate, and while online the location every 10 seconds.
import { reloadPage } from "../lib/back";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { claimInvites, HAS_PASSWORD } from "../lib/admin";
import { getRider, sendLocation, setOnline, shouldSendLocation, type RiderGateState, type RiderRow } from "../lib/rider";
import { ensureSession, getClient, signOutHere } from "../lib/supabase";
import { SignIn } from "./SignIn";
import { StaffLanding, Waiting } from "../ui";
import { GoogleWelcome } from "./OtpSheet";
import { ScooterIcon } from "../ui/LineIcons";
import { useAlerts } from "../lib/useAlerts";

export function RiderGate({ children }: { children: (gate: RiderGateState) => ReactNode }) {
  const [rider, setRider] = useState<RiderRow | null | undefined>(undefined);   // undefined: still loading
  const [uid, setUid] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState(false);   // epic 1953: the claim was refused because the account has a password
  const [anonymous, setAnonymous] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [noLocation, setNoLocation] = useState(false);   // story 1497: the phone refused the location while Online; the rider is told, since the customer cannot see him
  const lastSent = useRef<number | null>(null);
  const alerts = useAlerts("rider", !!rider);

  useEffect(() => {
    ensureSession().then(async (id) => {
      setUid(id);
      let guest = true;
      try { const { data } = await getClient().auth.getUser(); guest = data.user?.is_anonymous !== false; setAnonymous(guest); } catch { /* unknown: treat as not signed in */ }
      let r = await getRider(getClient(), id);
      const claimed = !r && !guest ? await claimInvites(getClient()) : 0;
      setHasPassword(claimed === -1);
      if (claimed > 0) r = await getRider(getClient(), id);   // story 875: an invite the sign-up trigger missed
      setRider(r);
    }, () => setRider(null))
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
    if (!online || !uid || !("geolocation" in navigator)) return void setNoLocation(false);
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
  }, [online, uid, front]);

  const signOut = async () => { try { await signOutHere(); } catch { /* offline */ } reloadPage(); };
  if (rider === undefined) return <><header className="ui-head"><h1>Deliveries</h1></header><Waiting /></>;
  if (!rider) return (   // R1 when there is no Google sign-in yet, R2 when the account is not on the rider list
    anonymous ? <GoogleWelcome title="Rider" sub="Your next delivery shows here." food="tray" error={error} /> : (
    <StaffLanding kicker="Rider app · one delivery at a time" app="Rider" right="Signed in" label="Not a rider" error={error}>
            <>
              <h2 className="ui-slip-title">Not a rider yet</h2>
              <p role="status">{hasPassword ? HAS_PASSWORD : <>This Google account is not on the rider list. Ask the admin to add it, then open this page again.</>}</p>
              <button type="button" className="ui-btn big" onClick={() => reloadPage()}>Check again</button>
              <button type="button" className="ui-btn ghost big" onClick={() => void signOut()}>Sign out</button>
            </>
    </StaffLanding>
    )
  );
  const flip = async () => {
    if (!uid) return;
    const next = !rider.online;
    if (next && alerts.state === "ask") void alerts.turnOn();   // a rider who works must hear of a delivery: the phone asks at the tap that starts his work
    setError(null);
    if (await setOnline(getClient(), uid, next)) setRider({ ...rider, online: next });
    else setError("Could not change your status. Try again.");
  };
  return (
    <>
      {error && <p role="alert" className="ui-note error">{error}</p>}
      {noLocation && <p role="status" className="ui-note error">Location band hai. Phone ki settings me is app ko location allow karein, tabhi customer ko aap dikhenge.</p>}
      {children({ name: rider.name, phone: rider.phone ?? null, online, flip, signOut })}
    </>
  );
}
