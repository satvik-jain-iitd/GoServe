// The bill (CUSTOMER-021 and 022; CR-0055, 0072, 0076, 0081, 0084, 0088, 0101, 0102, 0149). The receipt on the coloured top, who and where, one line for how you pay, one button.
// The button always says the one thing that is missing. A dish that is sold out is asked about on the bill itself, one at a time, with the total above each answer.
import { useEffect, useRef, useState } from "react";
import type { Asking, Bill, Row } from "../lib/bill";
import { NO_PRICE, SIGN_IN_LINE } from "../lib/errorLines";
import type { Dish } from "../lib/menu";
import { formatRupees } from "../lib/money";
import type { Way, Ways } from "../lib/payWays";
import { isPhone } from "../lib/profile";
import type { Quote } from "../lib/quote";
import { TornTop } from "../ui";
import { Fold } from "../ui/Fold";
import { Go, Pair } from "../ui/Pair";
import { PayLine, PaySheet } from "../ui/PayUsing";
import { OfflineEmpty } from "./OfflineEmpty";

type Props = {
  bill: Bill; total: number; quote: Quote | null; kitchenName: string; pin: string | null;
  loading?: boolean; failure?: "offline" | "server" | null; onRetry?: () => void;   // loading: the price is being worked out. failure: it could not be had; Try again asks for it (story 1766)
  menu?: Dish[];   // the words and the photo of the dish that is suggested
  onAnswer: (id: string, a: "swap" | "out" | null) => void; onPickAnother: (id: string) => void;   // null: Change, ask that one again
  far?: boolean;   // the phone is somewhere else (stories 1548, 1871): said in words, no km
  address: string; confirmed: boolean; onChangePlace: () => void; onConfirmPlace: () => void;   // story 1532: the words of the stored place, never a text box; confirmed = it has a point the customer set
  note: string; onNote: (v: string) => void;   // story #935: one optional line for the kitchen, up to 200 characters
  details?: { phone: string; onPhone: (v: string) => void; saved: string | null };   // story 1417: the phone once, never the name; saved = the phone kept on the account
  offers?: { codeError: string | null; onApply: (code: string) => void; onRemove: () => void };   // story #588: only in a build with offers
  pay?: { ways: Ways | null; value: Way | null; last: Way | null; onPick: (w: Way) => void };
  sending: boolean; error: string | null; closed?: string | null; onSignIn?: () => void;   // closed: the kitchen closed under the bill; the bill is kept and Place order sleeps
  later?: { now: string; later: string; picked: boolean; onPick: (later: boolean) => void };   // CR-0147, part 7: the kitchen is busy; the first later half hour with room is offered beside now
  under?: string | null;   // story 1540: one short line under the title (the kitchen changed)
  onBack: () => void; onPlace: () => void;
};

export const NOTE_MAX = 200;
export const CONFIRM_PLACE_LINE = "Confirm your place on the map to place the order.";
// Story 1532: where the food goes, as words with Change (the Bill and You). The same row as the saved phone.
export const PlaceRow = ({ words, onChange, far = false }: { words: string; onChange: () => void; far?: boolean }) => (
  <>
    {far && <p className="ui-tell">You are far from this address</p>}
    <div className="ui-phone-row" role="group" aria-label="Serving at"><span><small className="mono">Serving at</small><span>{words.trim() || "Not set yet"}</span></span><button type="button" className="ui-pinmap-change" aria-label="Change address" onClick={onChange}>Change</button></div>
  </>
);
const plain = (paise: number) => formatRupees(paise).replace("₹", "");
export const BackChevron = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="ui-back" aria-label={label} onClick={onClick}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="square"><path d="M15 6l-6 6 6 6" /></svg>
  </button>
);

function BillRow({ r, onChange }: { r: Row; onChange: (id: string) => void }) {
  const name = `${r.qty} × ${r.name}`;
  if (!r.state) return <div><span>{name}</span><span>{r.was !== undefined && <s className="was"><span className="ui-hear">before </span>{plain(r.was)}</s>}{plain(r.paise)}</span></div>;
  if (r.state === "out") return <div className="ui-row-out"><s>{name}</s><button type="button" className="ui-link" aria-label={`Change ${r.name}`} onClick={() => onChange(r.ask!)}>Change</button></div>;
  return <div className={r.state === "now" ? "ui-row-now" : "ui-row-out"}><s>{name}</s><b>{r.why}</b></div>;
}

/** The question at the thumb. The bill stays sharp and in sight above it. */
export function AskPanel({ a, dish, onAnswer, onPickAnother }: { a: Asking; dish?: Dish; onAnswer: Props["onAnswer"]; onPickAnother: Props["onPickAnother"] }) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); }, [a.id]);   // a screen reader hears the next question in the same place
  const alt = a.alternative, price = alt && alt.price_paise - alt.discount_paise, off = alt ? Math.round((100 * alt.discount_paise) / Math.max(1, alt.price_paise)) : 0;
  return (
    <section className="ui-ask-panel" aria-label={a.gone ? "Not made here" : "Sold out"}>
      <div className="h"><h2 ref={head} tabIndex={-1}>{`${a.name} is ${a.gone ? "not made here" : "sold out"}`}</h2>{a.of > 1 && <span className="mono">{`${a.at} of ${a.of}`}</span>}</div>
      {alt ? (
        <div className="o">
          {dish?.image_url && <img src={dish.image_url} alt="" />}
          <div><b>{alt.name} instead</b>{dish?.description && <span className="w">{dish.description}</span>}
            <span><i className="mono">{`${formatRupees(price!)}${off > 0 ? " " : ""}`}{off > 0 && <s>{formatRupees(alt.price_paise)}</s>}</i>{off > 0 && ` · ${off}% off to say sorry`}</span></div>
        </div>
      ) : <p>{a.gone ? "This address has another kitchen." : "Nothing like it is on the menu today."}</p>}
      <div className="t mono" aria-hidden="true"><span>To pay {formatRupees(a.out_paise)}</span><span>{alt && a.with_paise !== null ? `To pay ${formatRupees(a.with_paise)}` : "You choose"}</span></div>
      <Pair label="What do you want?" parts={[
        { icon: "bin", word: "Take it out", say: `Take it out: ${a.name}. To pay ${formatRupees(a.out_paise)}`, onClick: () => onAnswer(a.id, "out") },
        alt ? { icon: "swap", word: "Swap it in", say: `Swap it in: ${alt.name}. To pay ${formatRupees(a.with_paise ?? 0)}`, kind: "main", onClick: () => onAnswer(a.id, "swap") }
          : { icon: "list", word: "Pick another", say: "Pick another dish from the menu", kind: "main", onClick: () => onPickAnother(a.id) },
      ]} />
    </section>
  );
}

export function BillScreen({ later, bill, total, quote, loading = false, failure = null, onRetry, kitchenName, pin, menu, onAnswer, onPickAnother, address, far = false, confirmed, onChangePlace, onConfirmPlace, note, onNote, details, offers, pay, sending, error, closed, onSignIn, under, onBack, onPlace }: Props) {
  const [paying, setPaying] = useState(false), [changing, setChanging] = useState(false);   // changing: Change turns the saved phone into the field, in place
  const phoneRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (changing) phoneRef.current?.focus(); }, [changing]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (bill.asking) box.current?.querySelector(".ui-row-now")?.scrollIntoView?.({ block: "nearest" }); }, [bill.asking?.id]);   // eslint-disable-line react-hooks/exhaustive-deps   // on a long bill the struck dish is in sight
  const { asking, rows } = bill, empty = rows.length === 0;
  const noPrice = !!failure && !quote && !loading && !empty, wait = loading && !quote;
  const phoneOk = !details || isPhone(details.phone);
  const savedRow = !!details?.saved && isPhone(details.saved) && details.phone === details.saved && !changing;
  if (failure === "offline" && noPrice && onRetry) return <OfflineEmpty onRetry={onRetry} />;   // story 1785: no internet, the whole page says so; the bill stays in the app
  const amount = wait || noPrice ? "—" : formatRupees(total);
  // The one thing that is missing, in the order a person can do it: the phone, the map, then the order.
  const next: { words: string; go?: () => void } =
    noPrice ? { words: "Try again", go: onRetry }
    : bill.stands === 0 ? { words: "See the menu ›", go: onBack }
    : error === SIGN_IN_LINE && onSignIn ? { words: "Sign in ›", go: onSignIn }
    : closed ? { words: "Place order ›" }
    : !phoneOk ? { words: details!.phone.trim() ? "Check your phone number ›" : "Add your phone number ›", go: () => phoneRef.current?.focus() }
    : !confirmed ? { words: "Confirm on the map ›", go: onConfirmPlace }
    : { words: "Place order ›", go: wait ? undefined : onPlace };
  const line = closed ?? error, q = quote;
  return (
    <>
      <header className="ui-head">
        <BackChevron label="Back to menu" onClick={onBack} />
        <h1>Your bill</h1>
        {under && <p role="status" className="ui-head-under">{under}</p>}
      </header>
      <div ref={box} className="ui-scroll ui-bill" data-cue={asking ? "off" : undefined}>
        <div className="ui-under" aria-hidden="true" />
        <section className="ui-slip ui-slip-pad" data-theme="day" aria-label={empty ? "Empty bill" : "Items"}>
          <TornTop />
          <div className="ui-slip-body">
            <div className="ui-slip-head"><span>{[kitchenName, pin].filter(Boolean).join(" · ")}</span></div>
            {empty ? (
              <div className="ui-empty ui-empty-slip">
                <h2>Nothing on it yet</h2>
                <p className="ui-meta">Add a dish from the menu.</p>
                <button type="button" className="ui-btn" onClick={onBack}>See the menu</button>
              </div>
            ) : (
              <div className="ui-slip-lines">
                {rows.map((r) => <BillRow key={r.key} r={r} onChange={(id) => onAnswer(id, null)} />)}
                <div><span>Delivery</span><span>{q ? (q.fees.delivery_paise > 0 ? plain(q.fees.delivery_paise) : "Free") : "—"}</span></div>
                {q && q.fees.packaging_paise > 0 && <div><span>Packaging</span><span>{plain(q.fees.packaging_paise)}</span></div>}
                {q && q.tax_mode === "exclusive" && q.tax_paise > 0 && <div><span>Tax</span><span>{plain(q.tax_paise)}</span></div>}
                {q && q.coupon && q.discount_paise - (q.swap_discount_paise ?? 0) > 0 && <div><span>Discount · {q.coupon.code}</span><span>−{plain(q.discount_paise - (q.swap_discount_paise ?? 0))}</span></div>}
                {q && (q.early_friend_paise ?? 0) > 0 && <div><span>Early friend gift</span><span>−{plain(q.early_friend_paise!)}</span></div>}
              </div>
            )}
            <div className="ui-slip-rule" />
            <div className={empty ? "ui-slip-total ui-muted" : "ui-slip-total"}><b>To pay</b>
              <span data-testid="bill-total" className={wait || noPrice ? "ui-noprice" : undefined}>{bill.was !== null && !wait && <s className="was"><span className="ui-hear">before </span>{formatRupees(bill.was)}</s>}{wait ? "Thinking…" : noPrice ? "—" : formatRupees(total)}</span></div>
            {!empty && <button type="button" className="ui-btn ghost ui-add-more" onClick={onBack}>+ Add more</button>}
          </div>
        </section>
        {offers && quote && (
          <section aria-label="Offers" className="ui-offers">
            <h2 className="mono">Offers</h2>
            {quote.offers.map((o) => {
              const on = quote.coupon?.code === o.code;
              return <div key={o.code} className={on ? "on" : undefined}><span className={on ? "ui-pay-dot on" : "ui-pay-dot"} aria-hidden="true" /><span className="t"><b className="mono">{o.code}</b><small>{o.title}</small></span><span>Save {formatRupees(o.saves_paise)}</span>
                <button type="button" className="ui-pinmap-change" aria-label={`${on ? "Remove" : "Apply"} ${o.code}`} onClick={() => (on ? offers.onRemove() : offers.onApply(o.code))}>{on ? "Remove" : "Apply"}</button></div>;
            })}
          </section>
        )}
        {!empty && (
          <form className="ui-form ph-no-capture" onSubmit={(e) => e.preventDefault()}>
            {details && (savedRow
              ? <div className="ui-phone-row"><span><small className="mono">The rider calls you on</small><span className="mono">{details.phone}</span></span><button type="button" className="ui-pinmap-change" onClick={() => setChanging(true)}>Change</button></div>
              : <div className="ui-field"><label htmlFor="phone">Phone number · the rider calls you on it</label><input ref={phoneRef} id="phone" className="mono-input ui-eg" type="tel" placeholder="10 digit number" value={details.phone} inputMode="numeric" maxLength={10} autoComplete="tel-national" onChange={(e) => details.onPhone(e.target.value.replace(/\D/g, ""))} /></div>)}
            <PlaceRow words={address} onChange={onChangePlace} far={far} />
            {later && <section className="ui-later" aria-label="The kitchen is busy right now"><b>The kitchen is busy right now</b><div role="group" aria-label="When do you want it?">{([[false, later.now], [true, later.later]] as const).map(([l, w]) => <button key={w} type="button" aria-pressed={later.picked === l} onClick={() => later.onPick(l)}>{w}</button>)}</div></section>}
            <Fold words="Add a note for the kitchen" filled={note !== ""}>
              <div className="ui-field"><label htmlFor="note">Note for the kitchen (optional)</label><textarea id="note" className="ui-eg" rows={2} value={note} maxLength={NOTE_MAX} placeholder="e.g. less spicy, no onion" onChange={(e) => onNote(e.target.value)} /><p className="mono ui-note-count"><span>{note.length} / {NOTE_MAX}</span></p></div>
            </Fold>
            {offers && <Fold words="Add a code" filled={!!offers.codeError}><CodeField error={offers.codeError} onApply={offers.onApply} /></Fold>}
          </form>
        )}
      </div>
      {asking && !wait && !noPrice ? <AskPanel a={asking} dish={menu?.find((d) => d.id === asking.alternative?.menu_item_id)} onAnswer={onAnswer} onPickAnother={onPickAnother} /> : !empty && (
        <div className="ui-sticky float bill-foot">
          {noPrice && <p className="ui-bar-note ui-bar-fail" role="alert"><span aria-hidden="true" className="ui-mark">!</span>{NO_PRICE}</p>}
          {pay && <PayLine way={pay.value} amount={amount} rests={sending} onOpen={pay.ways ? () => setPaying(true) : undefined} />}
          {line && !noPrice && <p className="ui-foot-line" role="alert">{line}</p>}
          <Go busy={sending} off={!next.go} onClick={next.go}>{next.words}</Go>
        </div>
      )}
      {paying && pay?.ways && <PaySheet ways={pay.ways} value={pay.value} last={pay.last} total={wait || noPrice ? null : total} onPick={(w) => { pay.onPick(w); setPaying(false); }} onClose={() => setPaying(false)} />}
    </>
  );
}

function CodeField({ error, onApply }: { error: string | null; onApply: (code: string) => void }) {
  const [typed, setTyped] = useState("");
  const go = () => { if (typed.trim()) onApply(typed); };
  return (
    <div className="ui-field"><label htmlFor="code">Code</label>
      <div className="ui-code-field"><input id="code" className="mono-input ui-eg" autoCapitalize="characters" value={typed} maxLength={40} aria-invalid={error ? true : undefined} onChange={(e) => setTyped(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); go(); } }} /><button type="button" className="ui-btn ghost" onClick={go}>Apply</button></div>
      {error && <p role="alert" className="ui-field-error">{error}</p>}
    </div>
  );
}
