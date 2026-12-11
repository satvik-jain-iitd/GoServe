// Story #1049 part 2 (board N0): first open, after the number, the customer is asked for order alerts once, so they never have to find the switch in the profile.
// Turn on asks the phone's notification permission and moves on either way; I'll check the app myself moves on and the profile switch stays off.
import { Lockup } from "../ui";
import { useRef } from "react";
import { useAfterMotion } from "../lib/afterMotion";

type Props = { busy: boolean; error?: string | null; onTurnOn: () => void; onNotNow: () => void };   // error: card CR-0028, a set-up that failed after Allow

export function AlertsAsk({ busy, error, onTurnOn, onNotNow }: Props) {
  const sample = useRef<HTMLDivElement>(null);
  const ask = useAfterMotion(sample) ? "ui-arrive" : "ui-await";   // story 1524: the two buttons show when the sample alert has landed; their space is kept
  return (
    <section className="ui-landing">
      <header className="ui-landing-head">
        <h1><Lockup /></h1>
        <div className="ui-zigzag" aria-hidden="true" />
        <p className="ui-kicker">Hot meals from our kitchen for you in 20 mins</p>
      </header>
      <div className="ui-slip" role="group" aria-label="Order alerts">
        <div className="ui-slip-body">
          <h2 className="ui-slip-title">Get order alerts</h2>
          <p className="ui-slip-why">We tell you when your food leaves the kitchen and when it is at your door.</p>
          <span aria-hidden="true" className="ui-bellbadge ui-hero-abs"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg></span>
          {/* stories 1376 (board N0c): a sample alert under the bell; it drops in once like a phone alert */}
          <div ref={sample} aria-hidden="true" className="ui-alert-sample"><span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg></span><span><span className="mono">GOSERVE · now</span><span>Your rider is at your door.</span></span></div>
          {/* CR-0031: the sample shows the real arriving alert's words; the line names settings (the customer does not know the You page yet). CR-0028: a failed set-up says so here, in walnut. */}
          {error ? <p role="alert" className="ui-slip-later ui-push ui-slip-error">{error}</p> : <p className="ui-slip-later ui-push">You can turn this on later in settings.</p>}
          {/* CR-0029: while the phone is asked, Turn on alerts keeps its fill and words with the bar of CR-0007; the other button rests at 50% */}
          <button type="button" className={`ui-btn ghost big ${ask}${busy ? " ui-rest" : ""}`} aria-disabled={busy || undefined} onClick={() => { if (!busy) onNotNow(); }}>I'll check the app myself</button>
          <button type="button" className={`ui-btn big ${ask}${busy ? " is-busy" : ""}`} aria-busy={busy || undefined} onClick={() => { if (!busy) onTurnOn(); }}>Turn on alerts{busy && <span className="ui-busy-bar" aria-hidden="true" />}</button>
        </div>
      </div>
    </section>
  );
}
