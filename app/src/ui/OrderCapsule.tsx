// Story 1895 (board G2): the live-order capsule on the menu. Words come from lib/capsule; the icons are the board's (one 24 grid, one 1.8 stroke).
import type { ReactNode } from "react";
import type { CapsuleLine, CapsuleState } from "../lib/capsule";

const ICONS: Record<CapsuleState, ReactNode> = {
  placed: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  cooking: <><path d="M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" /><path d="M3 10h18M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2" /></>,
  ready: <><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  way: <><circle cx="6" cy="17" r="2.6" /><circle cx="18" cy="17" r="2.6" /><path d="M8.6 17h6.8" /><path d="M15.4 17l-2-8H11" /><path d="M3.4 17c0-3 2-5 5-5h3.4" /><path d="M15 9h3l1.5 3" /></>,
  door: <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  declined: <><circle cx="12" cy="12" r="8.5" /><path d="M7.3 10.7c.9.5 1.9.3 2.9-.7M16.7 10.7c-.9.5-1.9.3-2.9-.7" /><path d="M8.7 16.4c.9-1.4 2-2 3.3-2s2.4.6 3.3 2" /></>,
};

/** A zero-height slot placed just above the tabs (and above the cart bar when it shows): the capsule floats in it, so nothing on the menu moves. */
export function OrderCapsule({ line, onOpen }: { line: CapsuleLine; onOpen: () => void }) {
  return (
    <div className="ui-capsule-slot">
      <button type="button" className="ui-capsule" data-state={line.state} aria-label={`${line.head}. ${line.sub}. Open the order`} onClick={onOpen}>
        <span className="ui-capsule-icon" aria-hidden="true">
          <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="var(--gs-ink-green)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONS[line.state]}</svg>
        </span>
        <span className="ui-capsule-words"><b>{line.head}</b><span>{line.sub}</span></span>
        <span className="ui-capsule-go" aria-hidden="true">›</span>
      </button>
    </div>
  );
}
