// Story #1056, bug 1526, CUSTOMER-018 (CR-0096): the phone was not found on open. A sheet over the menu, once per app open: "Where to bring your food?". One line says why.
// The two last used addresses stand in the same card as on Your addresses; View all with the count is its last row. Then one bar: Try again and Search.
import { useEffect } from "react";
import { useBackCloses } from "../lib/back";
import type { SavedAddress } from "../lib/addresses";
import type { LocWhy } from "../lib/locate";
import { useSheetFit } from "../ui";
import { Icon } from "../ui/icons";
import { Pair } from "../ui/Pair";
import { iconFor } from "./DeliverToScreen";

type Props = { list: SavedAddress[]; selectedId: string | null; why: LocWhy; busy: boolean; onFind: () => void; onPick: (a: SavedAddress) => void; onViewAll: () => void; onSearch: () => void; onClose: () => void };
const LINE: Record<LocWhy, string> = { denied: "Location is blocked.", still: "Location is still blocked.", refused: "Location is blocked.", off: "Location is off.", switchOff: "Location is off.", either: "Location is off or blocked.", again: "Location is still off or blocked.", slow: "Could not find you.", none: "Could not find you.", ask: "We do not know where you are." };

export function LocationOffSheet({ list, selectedId, why, busy, onFind, onPick, onViewAll, onSearch, onClose }: Props) {
  useBackCloses(true, onClose);   // story 1415
  const fit = useSheetFit();
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div ref={fit} className="ui-sheet-back" onClick={onClose}>
      <section className="ui-sheet ui-blocked" role="dialog" aria-modal="true" aria-label="Where to bring your food?" onClick={(e) => e.stopPropagation()}>
        <h2>Where to bring your food?</h2>
        <p className="ui-blocked-why" role="status">{LINE[why]} {list.length ? "Pick a saved place, or search." : "Search for your place."}</p>
        {list.length > 0 && (
          <div className="ui-saved-card">
            {list.slice(0, 2).map((a) => {
              const pinned = a.lat !== null && a.lng !== null;
              return (
                <button key={a.id} type="button" className={`ui-saved-row go${a.id === selectedId ? " pick" : ""}`} aria-current={a.id === selectedId || undefined} aria-label={pinned ? `Serve at ${a.label}` : `${a.label} has no pin. Set the pin`} onClick={() => onPick(a)}>
                  <span className="ui-chip-box" aria-hidden="true">{iconFor(a.label, false)}</span>
                  <span className="ui-saved-main"><span className="ui-saved-label"><span>{a.label}</span>{a.id === selectedId && <span className="ui-tag ready">Selected</span>}</span><span className="ui-saved-addr">{pinned ? a.address : "Set the pin"}</span></span>
                  <span className="arrow" aria-hidden="true">›</span>
                </button>
              );
            })}
            {list.length > 2 && <button type="button" className="ui-view-all" onClick={onViewAll}>View all {list.length} <Icon name="down" /></button>}
          </div>
        )}
        <Pair label="Where to bring your food?" parts={[{ icon: "retry", word: "Try again", say: "Try location again", busy, onClick: onFind }, { icon: "find", word: "Search", say: "Search your area", kind: "main", onClick: onSearch }]} />
      </section>
    </div>
  );
}
