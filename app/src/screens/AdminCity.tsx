// CR-0128, 0134, 0150: the kitchens with their state, the riders with what they do now, who still has to sign in, the admins; a sheet for each person; one page to add a person and one to send the link.
import { useEffect, useState } from "react";
import { addPerson, cancelInvite, inviteLink, isOwner, removePerson, riderProblem, setRiderDetails, type Invite, type KitchenRow, type Person, type PersonKind, type RiderListRow } from "../lib/admin";
import { dayWord, kitchenState, readRiderDay, riderDoes, showNumber, type AdminRow, type RiderDay } from "../lib/adminDay";
import { needTitle, onlineWords, shortHour } from "../lib/adminCare";
import { getClient } from "../lib/supabase";
import { Waiting } from "../ui";
import { AskSheet, Bar, By, Dot, Field, Inner, Pick, TabFoot } from "../ui/Admin";
import { Row, Sign, StaffPage, StaffTop } from "../ui/Staff";
import { CouldNotLoad, RIDER } from "./AdminOrders";
import { useRiderHours } from "./AdminCare";
import type { City, Go } from "./AdminScreen";
import { riderSaidLine } from "./Said";

export const nameOf = (p: { email: string | null; user_id?: string }): string => { const n = (p.email ?? "").split("@")[0]; return n ? n[0].toUpperCase() + n.slice(1) : "No email"; };
const KIND: Record<PersonKind, string> = { kitchen: "Kitchen staff", rider: "Rider", admin: "Admin" };
const LINK_WORDS: Record<PersonKind, string> = { kitchen: "Open this link and tap Continue with Google to start in your kitchen on GoServe.", rider: "Open this link and tap Continue with Google to start riding with GoServe.", admin: "Open this link and tap Continue with Google to run GoServe as an admin." };
/** The phone's own share sheet, else the link is copied. What it says back, or null when the sheet showed. */
export async function shareLink(kind: PersonKind): Promise<string | null> {
  const url = inviteLink(kind, window.location.origin);
  if (typeof navigator.share === "function") { try { await navigator.share({ title: "GoServe", text: LINK_WORDS[kind], url }); return null; } catch (e) { if (e instanceof DOMException && e.name === "AbortError") return null; /* the sheet failed: copy instead */ } }
  return await copyLink(kind);
}
export async function copyLink(kind: PersonKind): Promise<string> { const url = inviteLink(kind, window.location.origin); try { await navigator.clipboard.writeText(url); return "Link copied."; } catch { return `Copy this link: ${url}`; } }

type Open = { s: "rider"; r: RiderListRow; p: Person | null } | { s: "name"; r: RiderListRow; email: string } | { s: "person"; p: Person } | { s: "remove"; p: Person; name: string } | { s: "invite"; i: Invite } | null;
export function usePeople(onChanged: () => Promise<void>, go: (p: Go) => void) {
  const [open, setOpen] = useState<Open>(null), [note, setNote] = useState<string | null>(null), close = () => setOpen(null), done = async () => { setOpen(null); await onChanged(); };
  const sheet = open && (open.s === "rider" ? <RiderSheet r={open.r} p={open.p} onClose={close} onRemove={() => open.p && setOpen({ s: "remove", p: open.p, name: open.r.name ?? nameOf(open.p) })} onSaid={(said) => { close(); go({ k: "said", said }); }} />
    : open.s === "name" ? <NameSheet r={open.r} email={open.email} onClose={close} onDone={done} />
      : open.s === "person" ? <AskSheet title={nameOf(open.p)} sub={`${KIND[open.p.kind]}. ${open.p.email ?? ""}`} onClose={close} parts={[{ icon: "bin", word: "Remove", kind: "warn", onClick: () => setOpen({ s: "remove", p: open.p, name: nameOf(open.p) }) }, { icon: "close", word: "Close", onClick: close }]} />
        : open.s === "remove" ? <RemoveSheet p={open.p} name={open.name} onClose={close} onDone={done} /> : <InviteSheet i={open.i} onClose={close} onDone={done} onSaid={(t) => { close(); setNote(t); }} />);
  return { setOpen, note, sheet };
}

export function AdminCity({ city, down, live, now, go, onAgain }: { city: City | null; down: boolean; live: AdminRow[]; now: number; go: (p: Go) => void; onAgain: () => Promise<void> }) {
  const { setOpen, note, sheet } = usePeople(onAgain, go), ahead = useRiderHours(city?.kitchens ?? [], now);
  if (!city) return down ? <CouldNotLoad title="City" onAgain={() => void onAgain()} /> : <><StaffTop title="City" sub="Loading…" /><Waiting /></>;
  const { kitchens, people, invites, riders } = city, states = kitchens.map((k) => ({ k, s: kitchenState(k, live.filter((o) => o.kitchen_id === k.id).length, now) }));
  const open = states.filter((x) => x.s.state === "open" || x.s.state === "busy").length, online = (riders ?? []).filter((r) => r.online).length;
  const short = ahead ? shortHour(ahead.hours, online) : null;
  const rows = riders ?? [], lost = people.filter((p) => p.kind === "rider" && riders && !riders.some((r) => r.user_id === p.user_id)), emailOf = (id: string) => people.find((p) => p.kind === "rider" && p.user_id === id) ?? null;
  const sub = `${open} ${open === 1 ? "kitchen" : "kitchens"} open${riders ? `, ${online} ${online === 1 ? "rider" : "riders"} online` : ""}`;
  return (
    <>
      <StaffTop title="City" sub={sub} />
      <StaffPage>
        <section className="ks-card rows" aria-label="Kitchens"><h2 className="ks-group">Kitchens</h2>
          {states.length === 0 && <Row sign="hat" title="No kitchen yet" sub="Add the first one below" />}
          {states.map(({ k, s }) => <Row key={k.id} sign="hat" title={k.name} sub={s.line} end={<Dot word={s.word} look={s.state === "busy" ? "busy" : s.state === "open" ? undefined : "off"} />} onClick={() => go({ k: "kitchen", id: k.id })} />)}
        </section>
        <h2 className="ks-group">Riders</h2>
        <div className="ks-list">
          {riders && short && <Row tone="y" mark={RIDER} title={needTitle(short)} sub={onlineWords(online, true)} onClick={() => go({ k: "riders" })} />}
          {!riders && <Row tone="y" sign="user" title="Could not read the riders" sub="Who is online is not known now" right={<button type="button" className="do" onClick={() => void onAgain()}>Try again</button>} />}
          {riders && !rows.length && !lost.length && <Row mark={RIDER} title="No rider yet" sub="Add the first one below" />}
          {rows.map((r) => { const p = emailOf(r.user_id), named = !!r.name?.trim() && !!r.phone; return named
            ? <Row key={r.user_id} mark={RIDER} title={r.name!} sub={riderDoes(r, live)} end={<Dot word={r.online ? "Online" : "Offline"} look={r.online ? undefined : "off"} />} onClick={() => setOpen({ s: "rider", r, p })} />
            : <Row key={r.user_id} tone="y" sign="user" title={r.name?.trim() ? `${r.name.trim()} has no number` : "A rider without a name"} sub={p?.email ?? "No email"} right={<button type="button" className="do" onClick={() => setOpen({ s: "name", r, email: p?.email ?? "" })}>{r.name?.trim() ? "Add number" : "Add name"}</button>} />; })}
          {lost.map((p) => <Row key={p.user_id} tone="y" sign="user" title={nameOf(p)} sub="Not set up. Remove him and add him again." onClick={() => setOpen({ s: "person", p })} />)}
        </div>
        {invites.length > 0 && <><h2 className="ks-group">Waiting to sign in</h2><div className="ks-list">{invites.map((i) => <InviteRow key={i.id} i={i} onOpen={() => setOpen({ s: "invite", i })} />)}</div></>}
        <h2 className="ks-group">Admins</h2>
        <div className="ks-list">{people.filter((p) => p.kind === "admin").map((p) => (isOwner(p) ? <Row key={p.user_id} sign="crown" title={nameOf(p)} sub={p.email ?? ""} right={<small>Owner</small>} /> : <Row key={p.user_id} sign="user" title={nameOf(p)} sub={p.email ?? ""} onClick={() => setOpen({ s: "person", p })} />))}</div>
      </StaffPage>
      <TabFoot text={note} parts={[{ icon: "plus", word: "Add a kitchen", onClick: () => go({ k: "details", id: null }) }, { icon: "plus", word: "Add a person", onClick: () => go({ k: "person" }) }]} />
      {sheet}
    </>
  );
}
/** Send again on the right, the sheet with Take back under the rest of the row. */
export const InviteRow = ({ i, onOpen }: { i: Invite; onOpen: () => void }) => <Row sign="send" title={i.email} sub={`${KIND[i.kind]} · asked on ${dayWord(i.created_at)}`} right={<button type="button" className="do all" aria-label={`Send again to ${i.email}`} onClick={onOpen}>Send again</button>} />;

function RiderSheet({ r, p, onClose, onRemove, onSaid }: { r: RiderListRow; p: Person | null; onClose: () => void; onRemove: () => void; onSaid: (s: NonNullable<RiderDay["said"]>) => void }) {
  const [d, setD] = useState<RiderDay | null>(null), [down, setDown] = useState(false);
  useEffect(() => { let on = true; readRiderDay(getClient(), r.user_id).then((x) => { if (on) setD(x); }, () => { if (on) setDown(true); }); return () => { on = false; }; }, [r.user_id]);
  const said = d?.said ?? null, line = down ? "Could not load" : !d ? "Loading…" : said ? riderSaidLine(said, "") : "No stars yet", open = said && said.orders > 0 ? () => onSaid(said) : undefined;
  return (
    <AskSheet label={r.name ?? "Rider"} onClose={onClose} parts={[{ icon: "bin", word: "Remove", kind: "warn", off: !p, onClick: onRemove }, { icon: "call", word: "Call", kind: "main", href: `tel:${r.phone}` }]}>
      <div className="as-me"><i aria-hidden="true">{(r.name ?? "R")[0].toUpperCase()}</i><div><b>{r.name}</b><span>Rider · {showNumber(r.phone)}</span></div><Dot word={r.online ? "Online" : "Offline"} look={r.online ? undefined : "off"} /></div>
      <div className="ks-list"><Row sign="box" title={r.online ? "Delivered today" : "Delivered this week"} right={<span className="m">{d ? (r.online ? d.today : d.week) : "–"}</span>} /><Row sign="star" title="What customers said" sub={line} onClick={open} /></div>
    </AskSheet>
  );
}
function NameSheet({ r, email, onClose, onDone }: { r: RiderListRow; email: string; onClose: () => void; onDone: () => Promise<void> }) {
  const [name, setName] = useState(r.name ?? ""), [phone, setPhone] = useState(showNumber(r.phone)), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const save = async () => { const wrong = riderProblem(name, phone); if (wrong) return setError(wrong); setBusy(true); const e = await setRiderDetails(getClient(), r.user_id, name, phone); setBusy(false); if (e) setError(e); else await onDone(); };
  return <AskSheet over={email} title="Who is this rider?" error={error} onClose={onClose} parts={[{ icon: "close", word: "Not now", onClick: onClose }, { icon: "check", word: "Save", kind: "main", busy, onClick: () => void save() }]}><Field label="Name" value={name} maxLength={40} autoComplete="off" onChange={(v) => { setName(v); setError(null); }} /><Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="off" value={phone} onChange={(v) => { setPhone(v); setError(null); }} /></AskSheet>;
}
function RemoveSheet({ p, name, onClose, onDone }: { p: Person; name: string; onClose: () => void; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const go = async () => { setBusy(true); const e = await removePerson(getClient(), p); setBusy(false); if (e) setError(e); else await onDone(); };
  return <AskSheet title={`Remove ${name}?`} sub="They lose access at once. Past orders stay." error={error} onClose={onClose} parts={[{ icon: "bin", word: "Remove", kind: "danger", busy, onClick: () => void go() }, { icon: "check", word: "Keep", onClick: onClose }]} />;
}
function InviteSheet({ i, onClose, onDone, onSaid }: { i: Invite; onClose: () => void; onDone: () => Promise<void>; onSaid: (t: string) => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const take = async () => { setBusy(true); const e = await cancelInvite(getClient(), i.id); setBusy(false); if (e) setError(e); else await onDone(); };
  return <AskSheet title={i.email} sub={`${KIND[i.kind]}. Has not signed in yet. Send the link again, or take it back.`} error={error} onClose={onClose} parts={[{ icon: "bin", word: "Take back", kind: "warn", busy, onClick: () => void take() }, { icon: "share", word: "Send link", kind: "main", onClick: () => void shareLink(i.kind).then((t) => (t ? onSaid(t) : onClose())) }]} />;
}

export function AddPerson({ kitchens, onBack, onAdded }: { kitchens: KitchenRow[]; onBack: () => void; onAdded: (r: { name: string; email: string; kind: PersonKind } | null) => Promise<void> }) {
  const on = kitchens.filter((k) => k.active);
  const [kind, setKind] = useState<PersonKind>("kitchen"), [email, setEmail] = useState(""), [kitchen, setKitchen] = useState(on.length === 1 ? on[0].id : ""), [name, setName] = useState(""), [phone, setPhone] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const send = async () => {
    const wrong = !/^\S+@\S+\.\S+$/.test(email.trim()) ? "Type the whole email." : kind === "kitchen" && !kitchen ? "Pick a kitchen." : kind === "rider" ? riderProblem(name, phone) : null;
    if (wrong) return setError(wrong);
    setBusy(true); setError(null);
    const { error: e, invited } = await addPerson(getClient(), email, kind, kitchen || null, kind === "rider" ? { name, phone } : undefined);
    if (e) { setBusy(false); return setError(e); }
    await onAdded(invited ? { name: kind === "rider" ? name.trim() : nameOf({ email: email.trim() }), email: email.trim().toLowerCase(), kind } : null);
  };
  const set = (f: (v: string) => void) => (v: string) => { f(v); setError(null); };
  return (
    <Inner title="Add a person" sub="They sign in with this email" onBack={onBack} text={error} loud foot={[{ icon: "close", word: "Not now", onClick: onBack }, { icon: "check", word: "Add person", kind: "main", busy, onClick: () => void send() }]}>
      <div className="as-form top">
        <div className="af"><span className="lb">Who is it?</span><Bar label="Who is it?" now={kind} parts={[["kitchen", "Kitchen"], ["rider", "Rider"], ["admin", "Admin"]]} onPick={(k) => { setKind(k); setError(null); }} /></div>
        <Field label="Email" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" value={email} onChange={set(setEmail)} />
        {kind === "kitchen" && <Pick label="Kitchen" value={kitchen} empty="Pick a kitchen" list={on.map((k) => [k.id, k.name])} onChange={set(setKitchen)} />}
        {kind === "rider" && <><Field label="Name" value={name} maxLength={40} autoComplete="off" onChange={set(setName)} /><Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="off" value={phone} onChange={set(setPhone)} /></>}
      </div>
      <By>{kind === "kitchen" ? "They see the orders of this kitchen only." : kind === "rider" ? "Customers see this name, and can call this number during a delivery." : "They can change everything, except the owner."}</By>
    </Inner>
  );
}
export function SendLink({ name, email, kind, onBack }: { name: string; email: string; kind: PersonKind; onBack: () => void }) {
  const [note, setNote] = useState<string | null>(null), word = kind === "kitchen" ? "kitchen" : kind;
  return (
    <Inner title="Send the link" sub={`${name}, ${kind === "kitchen" ? "kitchen staff" : kind}`} onBack={onBack} text={note} foot={[{ icon: "copy", word: "Copy link", onClick: () => void copyLink(kind).then(setNote) }, { icon: "share", word: "Share", kind: "main", onClick: () => void shareLink(kind).then(setNote) }]}>
      <div className="ks-card"><div className="ks-ok"><i aria-hidden="true"><Sign name="check" size={30} stroke={2.6} /></i><div><b>{name} is added</b><span>{kind === "kitchen" ? "Kitchen staff" : kind === "rider" ? "A rider" : "An admin"} from the first sign&#8209;in on.</span></div></div></div>
      <h2 className="ks-group">What happens next</h2>
      <div className="ks-list"><Row sign="send" title="Opens the link you send" sub={`The ${word} link of GoServe`} /><Row sign="user" title="Taps Continue with Google" sub={`With ${email}`} />{kind === "rider" ? <Row mark={RIDER} title="Sees the deliveries" sub="Nothing to install" /> : kind === "kitchen" ? <Row sign="hat" title="Sees the kitchen's orders" sub="Nothing to install" /> : <Row sign="crown" title="Sees this app" sub="Nothing to install" />}</div>
    </Inner>
  );
}
