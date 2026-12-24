// Design review, CR-0083 (all apps): two or three answers share one bar, on one level, the same size. The one that goes back or stops is on the left; the one
// that moves on is on the right and is the filled one. CR-0095: after a tap the working part shows a yellow line at its foot; the others rest and take no tap.
import type { ReactNode, Ref } from "react";
import { Icon, type IconName } from "./icons";

export type Part = {
  icon?: IconName; mark?: ReactNode;   // mark: a picture in place of an icon (Google's own letter)
  word: string | null;                 // null: the icon alone (three ways to sign in, CR-0052)
  say?: string;                        // what a screen reader hears, when the word on the button is shorter than the thought
  kind?: "main" | "warn" | "takes" | "danger" | "asleep";   // main: filled. warn: walnut words, it only asks. takes: the tap does it and it can be undone. danger: walnut ground, the tap does it. asleep: it will be the main one, when something else on the page is done first
  busy?: boolean; off?: boolean; onClick?: () => void; submit?: boolean; id?: string; ref?: Ref<HTMLButtonElement>; expanded?: boolean;
  href?: string; away?: boolean;   // a call: a link, so the phone dials. away: another app or page (the map), and ours stays open behind it
};
export function Pair({ parts, label, className }: { parts: Part[]; label?: string; className?: string }) {
  const working = parts.some((p) => p.busy);
  return (
    <div className={`ui-pair${className ? ` ${className}` : ""}`} role="group" aria-label={label}>
      {parts.map((p, i) => {
        const rests = working && !p.busy;
        const inner = <>
            {p.mark ?? (p.icon && <Icon name={p.icon} size={p.word === null ? 28 : 22} />)}
            {p.word !== null && <span>{p.word}</span>}
            {p.busy && <span className="ui-busy-bar" aria-hidden="true" />}
          </>;
        if (p.href && !rests) return <a key={p.id ?? p.word ?? i} id={p.id} href={p.href} className={p.kind} onClick={p.onClick} {...(p.away ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a>;
        return (
          <button key={p.id ?? p.say ?? p.word ?? i} ref={p.ref} id={p.id} type={p.submit ? "submit" : "button"} aria-label={p.say && p.say !== p.word ? p.say : undefined} aria-busy={p.busy || undefined}
            aria-disabled={rests || undefined} aria-expanded={p.expanded} disabled={p.off} className={[p.kind, p.busy && "is-busy", rests && "rests"].filter(Boolean).join(" ") || undefined}
            onClick={() => { if (!working) p.onClick?.(); }}>{inner}</button>
        );
      })}
    </div>
  );
}

/** One full button that waits (CR-0095): it keeps its size and its words; the yellow line runs at its foot. */
export function Go({ children, busy, off, icon, kind, onClick, submit, id, say }: { children: ReactNode; busy?: boolean; off?: boolean; icon?: IconName; kind?: "ghost" | "danger"; onClick?: () => void; submit?: boolean; id?: string; say?: string }) {
  return (
    <button type={submit ? "submit" : "button"} id={id} aria-label={say} className={`ui-btn big${kind === "ghost" ? " ghost" : kind === "danger" ? " danger-fill" : ""}${busy ? " is-busy" : ""}`} aria-busy={busy || undefined} disabled={off} onClick={() => { if (!busy) onClick?.(); }}>
      {icon && <Icon name={icon} />}{typeof children === "string" ? <span>{children}</span> : children}
      {busy && <span className="ui-busy-bar" aria-hidden="true" />}
    </button>
  );
}
