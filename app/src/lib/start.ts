// How the customer app opens (CR-0080): the logo stands while the sign-in check and the search for the kitchen run, then the film (lib/opening.ts) opens into the next screen.
// A start with no answer for 4 s says so and offers Try again (CR-0001). The first open of a phone plays the box, every later open the pin.
import { useCallback, useEffect, useState } from "react";

export const STALL_MS = 4000;      // no answer for this long: two lines and Try again show under the logo
const KEY = "gs_intro_seen";       // the phone's first open is used up. The key is the old intro's, so a phone that has opened GoServe before gets the pin
export function introSeen(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return true; }   // blocked storage: never a film that would call every open the first
}
export function markIntroSeen(): void {
  try { localStorage.setItem(KEY, "1"); } catch { /* storage blocked: introSeen already answers true */ }
}

export type Start = { show: boolean; stalled: boolean; done: () => void };
/** The opening of one open. busy: the first checks still run. tries: goes up with each Try again, which shows the logo again. done: the film has ended. */
export function useStart(busy: boolean, tries: number): Start {
  const [over, setOver] = useState(-1);   // the try whose film has ended
  const [stalled, setStalled] = useState(false);
  const show = over < tries;
  useEffect(() => {
    setStalled(false);
    if (!busy || !show) return;
    const id = setTimeout(() => setStalled(true), STALL_MS);
    return () => clearTimeout(id);
  }, [busy, show, tries]);
  return { show, stalled: stalled && busy && show, done: useCallback(() => setOver(tries), [tries]) };
}
