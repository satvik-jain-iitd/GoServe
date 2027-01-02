// The kitchen app's door on the Ink v3 boards K1 and K2 (story H11, #194; story H3): only a kitchen's staff see its tickets. The gate also holds the open switch.
import { askSet, leftOver, ringTest, saidLater, sayLater, type PhoneSet } from "../lib/setUpPhone";
import { saveThisPhone } from "../lib/useAlerts";
import { SetUpPhone } from "./SetUpPhone";
import { reloadPage } from "../lib/back";
import { useEffect, useState, type ReactNode } from "react";
import { claimInvites, HAS_PASSWORD } from "../lib/admin";
import { hhmm, hhmmOf, outsideHours } from "../lib/kitchen";
import type { KitchenState } from "../lib/kitchenDay";
import { myKitchen } from "../lib/session";
import { ensureSession, getClient, signOutHere, unreachable, whoAmI } from "../lib/supabase";
import { SignIn } from "./SignIn";
import { Waiting } from "../ui";
import { Ask, FoodPhoto } from "../ui/Ask";
import { Pair } from "../ui/Pair";
import { StaffDown, StaffTop } from "../ui/Staff";
import { GoogleWelcome } from "./OtpSheet";

export type KitchenGateState = { kitchenId: string; name: string; open: boolean | null; busyUntil: string | null; opensAt: string | null; closesAt: string | null; outside: boolean; lat: number | null; lng: number | null; email: string | null; setState: (s: KitchenState) => Promise<void>; changing: boolean; retry: () => void; signOut: () => void };   // open null: the row could not be read
type Row = { name: string; open: boolean | null; busy_until: string | null; opens_at: string | null; closes_at: string | null; lat: number | null; lng: number | null };

const COLUMNS = "name, open, busy_until, opens_at, closes_at, lat, lng";
/** open null: the kitchen could not be read; the screen says so instead of guessing. */
async function readRow(k: string): Promise<Row> {
  const { data, error } = await getClient().from("kitchens").select(COLUMNS).eq("id", k).limit(1);
  const r = data?.[0] as Partial<Row> | undefined;
  return { name: r?.name ?? "Your kitchen", open: error || !r ? null : r.open !== false, busy_until: r?.busy_until ?? null, opens_at: r?.opens_at ?? null, closes_at: r?.closes_at ?? null, lat: r?.lat ?? null, lng: r?.lng ?? null };
}

export function KitchenGate({ children }: { children: (gate: KitchenGateState) => ReactNode }) {
  const [kitchenId, setKitchenId] = useState<string | null | undefined>(undefined);   // undefined: still loading
  const [row, setRow] = useState<Row | null>(null);
  const [anonymous, setAnonymous] = useState(true);
  const [email, setEmail] = useState<string | null>(null);   // story 849: the Google account shown on the Today tab
  const [error, setError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [hasPassword, setHasPassword] = useState(false);   // epic 1953: the claim was refused because the account has a password
  useEffect(() => {
    ensureSession().then(async (id) => {
      let guest = true;
      try { const me = await whoAmI(getClient()); guest = me.guest; setAnonymous(guest); setEmail(me.email); } catch { /* unknown: treat as not signed in */ }
      let k = await myKitchen(getClient(), id);
      const claimed = !k && !guest ? await claimInvites(getClient()) : 0;
      setHasPassword(claimed === -1);
      if (claimed > 0) k = await myKitchen(getClient(), id);   // story 875: an invite the sign-up trigger missed
      if (k) {
        setRow(await readRow(k));
      }
      setKitchenId(k);
    }, (e) => { if (unreachable(e)) { setAnonymous(false); setError("Could not load your kitchen. Check your connection."); } setKitchenId(null); }).catch(() => { setError("Could not load your kitchen. Check your connection."); setKitchenId(null); });
  }, [tries]);
  const [changing, setChanging] = useState(false);
  useEffect(() => {   // another phone of the kitchen, or the admin, may change it: read again each minute and when the page is looked at. A failed read changes nothing
    if (!kitchenId) return;
    const read = () => { if (document.visibilityState === "visible") void readRow(kitchenId).then((r) => { if (r.open !== null) setRow(r); }, () => undefined); };
    const t = setInterval(read, 60_000);
    document.addEventListener("visibilitychange", read);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", read); };
  }, [kitchenId]);
  // CR-0186: once, in our installed app: what this phone must allow so that it rings. Later: not again today.
  const [phoneSet, setPhoneSet] = useState<PhoneSet | null>(null);
  useEffect(() => { if (kitchenId && !saidLater()) void askSet("kitchen").then((s) => { if (s && leftOver(s) > 0) setPhoneSet(s); }); }, [kitchenId]);
  const signOut = async () => { try { await signOutHere(); } catch { /* offline */ } reloadPage(); };
  if (kitchenId === undefined) return <><StaffTop title="New" sub="Loading…" /><Waiting /></>;
  if (!kitchenId && error && !anonymous) return <StaffDown title="New" />;
  if (!kitchenId || !row) return (   // K1 when there is no Google sign-in yet, K2 when the account is not on the staff list
    anonymous ? <GoogleWelcome title="Kitchen" sub="New orders ring on this phone." food="tadka" error={error} /> : (
    <Ask look="staff" label="Not kitchen staff" title="Not kitchen staff yet" sub={hasPassword ? HAS_PASSWORD : "Ask the admin to add this account."} photo={<FoodPhoto food="dal" />}>
      <p className="ks-signed">Signed in as <b>{email ?? "this account"}</b></p>
      <Pair parts={[{ icon: "out", word: "Sign out", onClick: () => void signOut() }, { icon: "retry", word: "Check again", kind: "main", onClick: () => reloadPage() }]} />
    </Ask>
    )
  );
  const setState = async (to: KitchenState) => {
    setError(null); setChanging(true);
    const { data, error: failed } = await getClient().rpc("kitchen_state_set_v1", { p_kitchen: kitchenId, p_state: to });
    const a = data as { ok?: boolean; open?: boolean; busy_until?: string | null } | null;
    setChanging(false);
    if (failed || !a?.ok) setError("Could not change the kitchen. Try again."); else {
      if (to === "open" && row.open === false) void ringTest(getClient()).catch(() => null);   // NOTN-011: Open rings once, the whole way over our server, so the cook knows that it works
      setRow({ ...row, open: a.open === true, busy_until: a.busy_until ?? null });
    }
  };
  const opensAt = hhmmOf(row.opens_at), closesAt = hhmmOf(row.closes_at);
  return (
    <>
      {error && <p role="alert" className="ui-note error">{error}</p>}
      {children({ kitchenId, name: row.name, open: row.open, busyUntil: row.busy_until, opensAt, closesAt, outside: outsideHours(opensAt, closesAt, hhmm(new Date().toISOString())), lat: row.lat, lng: row.lng, email, setState, changing, retry: () => setTries((n) => n + 1), signOut })}
      {phoneSet && <SetUpPhone app="kitchen" first={phoneSet} onLater={() => { sayLater(); setPhoneSet(null); }} onRing={async () => { await saveThisPhone("kitchen", false).catch(() => "failed"); return ringTest(getClient()); }} />}
    </>
  );
}
