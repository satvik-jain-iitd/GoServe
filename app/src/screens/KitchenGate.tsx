// The kitchen app's door on the Ink v3 boards K1 and K2 (story H11, #194; story H3): only a kitchen's staff see its tickets. The gate also holds the open switch.
import { useEffect, useState, type ReactNode } from "react";
import { claimInvites, HAS_PASSWORD } from "../lib/admin";
import { hhmmOf } from "../lib/kitchen";
import { myKitchen } from "../lib/session";
import { ensureSession, getClient, signOutHere } from "../lib/supabase";
import { SignIn } from "./SignIn";
import { Skeleton, StaffLanding } from "../ui";
import { GoogleWelcome } from "./OtpSheet";
import { KadhaiIcon } from "../ui/LineIcons";

export type KitchenGateState = { kitchenId: string; name: string; open: boolean | null; opensAt: string | null; closesAt: string | null; lat: number | null; lng: number | null; email: string | null; flipOpen: () => Promise<void>; retry: () => void; signOut: () => void };   // open null: the row could not be read
type Row = { name: string; open: boolean | null; opens_at: string | null; closes_at: string | null; lat: number | null; lng: number | null };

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
      try { const { data } = await getClient().auth.getUser(); guest = data.user?.is_anonymous !== false; setAnonymous(guest); setEmail(data.user?.email ?? null); } catch { /* unknown: treat as not signed in */ }
      let k = await myKitchen(getClient(), id);
      const claimed = !k && !guest ? await claimInvites(getClient()) : 0;
      setHasPassword(claimed === -1);
      if (claimed > 0) k = await myKitchen(getClient(), id);   // story 875: an invite the sign-up trigger missed
      if (k) {
        const { data, error } = await getClient().from("kitchens").select("name, open, opens_at, closes_at, lat, lng").eq("id", k).limit(1);
        const r = data?.[0] as Partial<Row> | undefined;
        setRow({ name: r?.name ?? "Your kitchen", open: error || !r ? null : r.open !== false, opens_at: r?.opens_at ?? null, closes_at: r?.closes_at ?? null, lat: r?.lat ?? null, lng: r?.lng ?? null });   // unknown stays unknown: the switch is disabled
      }
      setKitchenId(k);
    }, () => setKitchenId(null)).catch(() => { setError("Could not load your kitchen. Check your connection."); setKitchenId(null); });
  }, [tries]);
  const signOut = async () => { try { await signOutHere(); } catch { /* offline */ } window.location.reload(); };
  if (kitchenId === undefined) return <><header className="ui-head"><h1>Your kitchen</h1><span className="meta">Loading…</span></header><div className="ui-pad"><Skeleton lines={3} /></div></>;
  if (!kitchenId || !row) return (   // K1 when there is no Google sign-in yet, K2 when the account is not on the staff list
    anonymous ? <GoogleWelcome kicker="Kitchen app · tickets in, food out" title="Sign in to cook" sub="Then: new orders ring on this phone." art={<KadhaiIcon />} error={error} /> : (
    <StaffLanding kicker="Kitchen app · tickets in, food out" app="Kitchen" right="Signed in" label="Not kitchen staff" error={error}>
            <>
              <h2 className="ui-slip-title">Not kitchen staff yet</h2>
              <p role="status">{hasPassword ? HAS_PASSWORD : <>This account is not kitchen staff. Ask the admin to add it to your kitchen, then open this page again.</>}</p>
              <button type="button" className="ui-btn big" onClick={() => window.location.reload()}>Check again</button>
              <button type="button" className="ui-btn ghost big" onClick={() => void signOut()}>Sign out</button>
            </>
    </StaffLanding>
    )
  );
  const flipOpen = async () => {
    setError(null);
    if (row.open === null) return;
    const { error: failed } = await getClient().rpc("set_kitchen_open", { p_kitchen: kitchenId, p_open: !row.open });
    if (failed) setError("Could not change the kitchen. Try again.");
    else setRow({ ...row, open: !row.open });
  };
  return (
    <>
      {error && <p role="alert" className="ui-note error">{error}</p>}
      {children({ kitchenId, name: row.name, open: row.open, opensAt: hhmmOf(row.opens_at), closesAt: hhmmOf(row.closes_at), lat: row.lat, lng: row.lng, email, flipOpen, retry: () => setTries((n) => n + 1), signOut })}
    </>
  );
}
