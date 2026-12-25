// The parts only the admin app has (CR-0124): fields, a row with a switch or a number, three numbers in a card, a state with its dot, a sheet that asks, photos with a number, the way back from each page.
// The measures are the approved drawings'.
import { useEffect, useId, useRef, type ReactNode, type InputHTMLAttributes } from "react";
import { useBackCloses } from "../lib/back";
import { useSheetFit } from "./index";
import { Pair, type Part } from "./Pair";
import { Sign, StaffFoot, StaffPage, StaffTop, type StaffSign } from "./Staff";
import "./admin.css";

/** One step for the phone's Back, for each page that lies over the tabs. */
export function Step({ onBack }: { onBack: () => void }) { useBackCloses(true, onBack); return null; }

/** A page inside: title, a line, what it holds, and one bar at the thumb. */
export function Inner({ title, sub, onBack, children, foot, text, loud }: { title: string; sub?: string; onBack: () => void; children: ReactNode; foot?: Part[]; text?: string | null; loud?: boolean }) {
  return <><StaffTop title={title} sub={sub} onBack={onBack} /><StaffPage>{children}</StaffPage>{(foot || text) && <div className="ks-foot in ad">{text && <p role={loud ? "alert" : "status"}>{text}</p>}{foot && <Pair parts={foot} />}</div>}</>;
}
export const TabFoot = ({ parts, text, loud }: { parts: Part[]; text?: string | null; loud?: boolean }) => <StaffFoot text={text} loud={loud} look="ad"><Pair parts={parts} /></StaffFoot>;

export function AskSheet({ over, right, title, sub, label, children, parts, error, onClose }: { over?: string; right?: string; title?: string; sub?: string; label?: string; children?: ReactNode; parts: Part[]; error?: string | null; onClose: () => void }) {
  const fit = useSheetFit(), box = useRef<HTMLElement>(null), last = useRef(onClose), busy = parts.some((p) => p.busy);
  last.current = () => { if (!busy) onClose(); };
  useBackCloses(true, () => last.current());
  useEffect(() => {
    if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") last.current(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);
  return (
    <div ref={fit} className="ui-sheet-back" onClick={() => last.current()}>
      <section ref={box} tabIndex={-1} className="ui-sheet ks-sheet as-sheet" role="dialog" aria-modal="true" aria-label={title ?? label} onClick={(e) => e.stopPropagation()}>
        {over && <div className="ks-over"><span>{over}</span>{right && <span>{right}</span>}</div>}
        {title && <h2>{title}</h2>}
        {sub && <p className="as-sub">{sub}</p>}
        {children}
        {error && <p role="alert" className="ui-field-error">{error}</p>}
        <Pair parts={parts} />
      </section>
    </div>
  );
}
export function Reasons<K extends string>({ title, list, now, onPick, className }: { title: string; list: [K, StaffSign, string][]; now: K | null; onPick: (k: K) => void; className?: string }) {
  return <div className={`ui-say-grid${className ? ` ${className}` : ""}`} role="group" aria-label={title}>{list.map(([id, sign, text]) => <button key={id} type="button" aria-pressed={now === id} onClick={() => onPick(id)}><Sign name={sign} size={21} /><span>{text}</span></button>)}</div>;
}
export const Next = ({ small = "What happens next", solid, children }: { small?: string; solid?: boolean; children: ReactNode }) => <p className={solid ? "ks-reads solid" : "ks-reads"}><small>{small}</small>{children}</p>;
/** Asks once more, with its word typed. */
export function TypeSheet({ title, sub, facts, small, word, act, icon, keep, busy, error, value, onValue, onDo, onClose }: { title: string; sub: string; facts?: [string, string][]; small?: ReactNode; word: string; act: string; icon: Part["icon"]; keep: string; busy?: boolean; error?: string | null; value: string; onValue: (v: string) => void; onDo: () => void; onClose: () => void }) {
  const ready = value.trim() === word;
  return (
    <AskSheet title={title} sub={sub} error={error} onClose={onClose} parts={[{ icon, word: act, kind: "danger", off: !ready, busy, onClick: onDo }, { icon: "check", word: keep, onClick: onClose }]}>
      {facts && <dl className="as-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {small}
      <Field label={`Type ${word} to go on`} value={value} onChange={onValue} autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} />
    </AskSheet>
  );
}

type In = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">;
export function Field({ label, note, value, onChange, sign, bad, was, unit, ...rest }: In & { label: string; note?: string; value: string; onChange: (v: string) => void; sign?: StaffSign; bad?: boolean; was?: string; unit?: string }) {
  const id = useId();
  return <div className="af"><label htmlFor={id}>{label}{note && <em> {note}</em>}</label><span className="af-in"><input id={id} value={value} aria-invalid={bad || undefined} onChange={(e) => onChange(e.target.value)} {...rest} />{sign && <Sign name={sign} size={20} stroke={2} />}{rest.type === "time" && !value && <span className="af-ph" aria-hidden="true">Time</span>}{(was || (unit && value)) && <span className="af-was" aria-hidden="true"><i>{value}</i>{was ? <s>{was}</s> : <em>{unit}</em>}</span>}</span></div>;
}
export function Pick({ label, value, onChange, list, empty }: { label: string; value: string; onChange: (v: string) => void; list: [string, string][]; empty?: string }) {
  const id = useId();
  return <div className="af"><label htmlFor={id}>{label}</label><span className="af-in"><select id={id} value={value} className={value ? undefined : "none"} onChange={(e) => onChange(e.target.value)}>{empty !== undefined && <option value="">{empty}</option>}{list.map(([k, w]) => <option key={k} value={k}>{w}</option>)}</select><Sign name="more" size={20} stroke={2} /></span></div>;
}
export const Two = ({ children }: { children: ReactNode }) => <div className="af-2">{children}</div>;

/** A line with what it sets on the right: a switch, a number, a counter. */
export function SetRow({ title, sub, dim, children, htmlFor }: { title: string; sub?: string; dim?: boolean; children?: ReactNode; htmlFor?: string }) {
  const words = <><b>{title}</b>{sub && <small>{sub}</small>}</>;
  return <div className={dim ? "ks-row set dim" : "ks-row set"}>{htmlFor ? <label className="w" htmlFor={htmlFor}>{words}</label> : <span className="w">{words}</span>}{children}</div>;
}
export function Switch({ title, sub, on, off, dim, onChange }: { title: string; sub?: string; on: boolean; off?: boolean; dim?: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return <SetRow title={title} sub={sub} dim={dim} htmlFor={id}><input id={id} className="ui-switch" type="checkbox" role="switch" aria-label={title} checked={on} disabled={off} onChange={(e) => onChange(e.target.checked)} /></SetRow>;
}
/** A small number with its sign in the same field: ₹25, 10%. Only digits are kept. */
export function Amount({ title, sub, value, onChange, before = "", after = "", off, max = 4 }: { title: string; sub?: string; value: string; onChange: (v: string) => void; before?: string; after?: string; off?: boolean; max?: number }) {
  const id = useId();
  return <SetRow title={title} sub={sub} htmlFor={id}><input id={id} className="as-num" inputMode="numeric" aria-label={title} disabled={off} value={value === "" ? before : `${before}${value}${after}`} onChange={(e) => { const typed = e.target.value, d = typed.replace(/\D/g, "").slice(0, max); onChange(after && !typed.includes(after) && d === value ? d.slice(0, -1) : d); }} /></SetRow>;
}
export function Counter({ label, words, onLess, onMore, less, more }: { label: string; words: string; onLess: () => void; onMore: () => void; less?: boolean; more?: boolean }) {
  return <div className="as-count" role="group" aria-label={label}><button type="button" aria-label="Less" disabled={less} onClick={onLess}>−</button><output aria-live="polite">{words}</output><button type="button" aria-label="More" disabled={more} onClick={onMore}>+</button></div>;
}
export function Bar<K extends string>({ label, now, parts, onPick, slim }: { label: string; now: K; parts: [K, string][]; onPick: (k: K) => void; slim?: boolean }) {
  return <div className={slim ? "as-bar slim" : "as-bar"} role="group" aria-label={label}>{parts.map(([k, w]) => <button key={k} type="button" aria-pressed={k === now} onClick={() => { if (k !== now) onPick(k); }}>{w}</button>)}</div>;
}
export const Stats = ({ list, line }: { list: [string, string][]; line?: boolean }) => <div className={line ? "as-stats line" : "as-stats"}>{list.map(([n, w]) => <div key={w}><b>{n}</b><small>{w}</small></div>)}</div>;
export const Lead = ({ title, children }: { title: string; children?: ReactNode }) => <div className="as-lead"><b>{title}</b>{children && <small>{children}</small>}</div>;
export const Dot = ({ word, look }: { word: string; look?: "busy" | "off" | "out" }) => <span className={look ? `as-dot ${look}` : "as-dot"}><i aria-hidden="true" />{word}</span>;
/** The quiet line under a card: who changed it last, what it means. */
export const By = ({ children }: { children: ReactNode }) => <p className="as-by">{children}</p>;
export const Photo = ({ src, no, today, h, children, onClick, label }: { src: string | null; no?: string; today?: boolean; h?: string; children?: ReactNode; onClick?: () => void; label?: string }) => {
  const inner = <>{src && <img src={src} alt="" />}{no && <span className={today ? "no td" : "no"}>{no}</span>}{children}</>;
  return onClick ? <button type="button" className={`as-photo ${h ?? ""}`} aria-label={label} onClick={onClick}>{inner}</button> : <div className={`as-photo ${h ?? ""}`}>{inner}</div>;
};
