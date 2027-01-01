// "You" of the Ink v3 board 09 (story H10d, #193; story D2): the details this phone remembers, order alerts, Day and Night, another phone, forget me, feedback.
import { useEffect, useRef, useState } from "react";
import { alertsLine } from "../lib/alerts";
import { useBackCloses } from "../lib/back";
import { DEFAULT_THEME, readPin, pinTheme, type Theme } from "../lib/theme";
import { useSheetFit } from "../ui";
import { SignIn } from "./SignIn";
import { Icon } from "../ui/icons";
import { Pair } from "../ui/Pair";
import { PlaceRow } from "./BillScreen";
import { YourData } from "./YourData";
import { ContactPage } from "./ContactPage";

type Props = {
  name: string; phone: string; address: string; far: boolean; pin: string | null; photo: string | null; email: string | null;
  onName: (v: string) => void; onPhone: (v: string) => void;
  alerts: "ask" | "on" | "off" | "none"; onAlerts: () => void; alertsError?: string | null;
  askHow?: boolean | null; onAskHow?: (on: boolean) => void;   // CR-0174: the question after a meal; null while it is not known
  onGivenName: (name: string) => void;   // story 527: the Google first name fills an empty name
  google: boolean;   // #2068: the admin's Google switch; off means no Google way anywhere
  onForget: () => void;
  onDeleteAccount: () => Promise<string | null>;   // story #771: deletes the account on the server; the answer is a message when it was refused, null when it worked
  onMenu: () => void; onAddresses: () => void; onOrders: () => void;   // story #1118: the Saved addresses and Your orders rows
};

const store = (): Storage | null => { try { return window.localStorage; } catch { return null; } };

export function AccountScreen({ google, name, phone, address, far, pin, photo, email, onName, onPhone, alerts, onAlerts, alertsError, askHow = null, onAskHow, onGivenName, onForget, onDeleteAccount, onMenu, onAddresses, onOrders }: Props) {
  const sheetRef = useSheetFit();   // story #975: the profile sheet follows the visual viewport too
  const [photoBad, setPhotoBad] = useState(false);
  const fit = useSheetFit();   // story #954: the overlay follows the visual viewport
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name, phone });   // story 640: Edit opens a draft; Save applies it, Cancel drops it
  const [look, setLook] = useState<Theme>(() => readPin(store()) ?? DEFAULT_THEME);
  const [signingOut, setSigningOut] = useState(false);   // story 1593: Sign out of this phone asks in a sheet
  const [deleting, setDeleting] = useState<null | { busy: boolean; error: string | null }>(null);   // story #771: the confirm sheet
  useBackCloses(deleting !== null, () => setDeleting(null));   // story 1415: Back keeps the account
  useBackCloses(signingOut, () => setSigningOut(false));   // Back stays signed in
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!signingOut) return;
    stay.current?.focus();   // the safe answer has the focus
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setSigningOut(false); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [signingOut]);
  const [data, setData] = useState(false);   // CR-0143: Your data, a page over this one
  const [contact, setContact] = useState(false);   // CR-0189: Contact and complaints
  const pick = (t: Theme) => { pinTheme(store(), document, t === DEFAULT_THEME ? null : t); setLook(t); };   // Day is the default, not a pin (#225)
  const arrow = <span className="go" aria-hidden="true">›</span>;
  return (
    <>
    <section ref={sheetRef} className="ui-you-page" role="dialog" aria-modal="true" aria-label="You">   {/* story #1118 (board Y4b): a full page, not a sheet */}
      <div className="ui-under" aria-hidden="true" />
      <header className="ui-you-top">
        <button type="button" className="ui-pinmap-back" aria-label="Back" onClick={onMenu}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
        </button>
        <h1>You</h1>
      </header>
      <div className="ui-account">
        <section className="ui-you-card lime ph-no-capture" aria-label="Delivery details" data-testid="account">
          <div className="ui-profile-head">
            <span className="ui-profile-photo" aria-hidden="true">{photo && !photoBad ? <img src={photo} alt="" width={48} height={48} referrerPolicy="no-referrer" onError={() => setPhotoBad(true)} /> : name.trim().charAt(0).toUpperCase() || "·"}</span>
            <div className="ui-profile-who"><h2>{name.trim() || "You"}</h2><span className="mono">{[phone, email].filter(Boolean).join(" · ") || "No details saved yet"}</span></div>
            {!editing && <button type="button" className="ui-link" aria-label="Edit delivery details" onClick={() => { setDraft({ name, phone }); setEditing(true); }}>Edit</button>}
          </div>
          {editing && (
            <div className="ui-form ui-form-flush">
              <div className="ui-field"><label htmlFor="acc-name">Your name</label><input id="acc-name" type="text" value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
              <div className="ui-field"><label htmlFor="acc-phone">Phone</label><input id="acc-phone" className="mono-input" type="tel" inputMode="numeric" maxLength={10} value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value.replace(/\D/g, "") })} /></div>
            </div>
          )}
          <PlaceRow words={address} onChange={onAddresses} far={far} />   {/* story 1532: the place's words; Change opens Deliver to */}
        </section>
        {google && <div className="ui-google ui-you-google"><SignIn returnTo="account" onGivenName={onGivenName} /></div>}
        <div className="ui-you-card">
          <button type="button" className="ui-row" onClick={onAddresses}><span>Saved addresses</span>{arrow}</button>
          <button type="button" className="ui-row" onClick={onOrders}><span>Your orders</span>{arrow}</button>
        </div>
        <div className="ui-you-card">
          <div className="ui-row ui-row-static">
            <label htmlFor="alerts" className="ui-row-label"><span>Order alerts</span>{alerts === "none" && <span className="ui-row-sub">{alertsLine(alerts)}</span>}</label>
            <input id="alerts" className="ui-switch" type="checkbox" role="switch" checked={alerts === "on"} disabled={alerts === "none"} onChange={onAlerts} />
          </div>
          {alerts === "on" && askHow !== null && (
            <div className="ui-row ui-row-static">
              <label htmlFor="ask-how" className="ui-row-label"><span>Ask me how it was</span></label>
              <input id="ask-how" className="ui-switch" type="checkbox" role="switch" checked={askHow} onChange={() => onAskHow?.(!askHow)} />
            </div>
          )}
          {alertsError && <p role="alert" className="ui-field-error">{alertsError}</p>}
          <section aria-label="Look" className="ui-look">
            <h2 className="mono">Look</h2>
            <div className="ui-pair ui-look-pair" role="group" aria-label="Look">
              <button type="button" aria-pressed={look === "day"} onClick={() => pick("day")}><Icon name="sun" size={20} /><span>Day</span></button>
              <button type="button" aria-pressed={look === "night"} onClick={() => pick("night")}><Icon name="moon" size={20} /><span>Night</span></button>
            </div>
          </section>
        </div>
        <div className="ui-you-card">
          <button type="button" className="ui-row" onClick={() => window.dispatchEvent(new Event("gs-feedback"))}><span className="ui-row-label"><span>Help us improve</span><span className="ui-row-sub">Tell us what to fix or add. We read every note.</span></span>{arrow}</button>
          {phone && <button type="button" className="ui-row" onClick={() => setData(true)}><span className="ui-row-label"><span>Your data</span><span className="ui-row-sub">What we keep, and your choices.</span></span>{arrow}</button>}
          <button type="button" className="ui-row" onClick={() => setContact(true)}><span className="ui-row-label"><span>Contact and complaints</span><span className="ui-row-sub">A person answers.</span></span>{arrow}</button>   {/* CR-0189 */}
        </div>
        <div className="ui-you-card risky">
          <button type="button" className="ui-row" onClick={() => setSigningOut(true)}><span>Sign out of this phone</span></button>
          <button type="button" className="ui-row" onClick={() => setDeleting({ busy: false, error: null })}><span>Delete my account</span></button>
        </div>
        <p className="mono ui-legal"><a href="/privacy/">Privacy</a> · <a href="/terms/">Terms</a></p>
      </div>
      {editing && (   /* story 1693: the answers sit in a bar at the bottom of the page, Cancel left and Save last, right */
        <div className="ui-edit-bar">
          <Pair parts={[{ icon: "close", word: "Cancel", onClick: () => setEditing(false) }, { icon: "check", word: "Save", kind: "main", onClick: () => { onName(draft.name); onPhone(draft.phone); setEditing(false); } }]} />
        </div>
      )}
    </section>
      {data && <YourData onBack={() => setData(false)} />}
      {contact && <ContactPage onBack={() => setContact(false)} />}
      {signingOut && (
        <div ref={fit} className="ui-sheet-back" onClick={() => setSigningOut(false)}>
          <div role="dialog" aria-modal="true" aria-label="Sign out of this phone?" className="ui-sheet ui-ask-sheet page" onClick={(e) => e.stopPropagation()}>
            <h2>Sign out of this phone?</h2>
            <p>This phone forgets your details. Your orders stay in your account.</p>
            <Pair parts={[{ icon: "stay", word: "Stay", say: "Stay signed in", ref: stay, onClick: () => setSigningOut(false) }, { icon: "out", word: "Sign out", kind: "main", onClick: onForget }]} />
          </div>
        </div>
      )}
      {deleting && (
        <div ref={fit} className="ui-sheet-back">
          <div role="dialog" aria-modal="true" aria-label="Delete your account?" className="ui-sheet ui-ask-sheet page">
            <h2>Delete your account?</h2>
            <p>Your orders and saved details are deleted. This cannot be undone.</p>
            {deleting.error && <p role="alert" className="ui-field-error">{deleting.error}</p>}
            <Pair parts={[{ icon: "bin", word: "Delete", kind: "danger", busy: deleting.busy, onClick: async () => { setDeleting({ busy: true, error: null }); const err = await onDeleteAccount(); if (err) setDeleting({ busy: false, error: err }); } },
              { icon: "check", word: "Keep it", onClick: () => setDeleting(null) }]} />
          </div>
        </div>
      )}
    </>
  );
}
