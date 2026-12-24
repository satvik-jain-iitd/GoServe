// Story #1049 part 3 and CUSTOMER-011, 012: no kitchen serves this place yet. CR-0078 (24 Dec 2026): the menu's shape, the place on the coloured top, the kitchen photos in
// the middle and one bar at the thumb: Change (back to the map) and Tell me (one stored ask per person and place), with Saved for a customer who has a saved address.
// After Tell me the co-founder's letter shows (story 1129, CR-0093).
import { useEffect, useRef, useState } from "react";
import { cardWords } from "../lib/pinMap";
import { KICKER, MOTTO, letterPlace, RULE, SIGN, SITE, TITLE, letterParas, letterText } from "../lib/founderLetter";
import { Icon } from "../ui/icons";
import { Pair, type Part } from "../ui/Pair";
import { Reel, type Slide } from "../ui/Reel";

const LINKEDIN = "https://www.linkedin.com/in/satvik-jain-iitd/";

type Props = { address: string; pin?: string | null; ask: "idle" | "busy" | "done"; error: string | null; offerPaise: number | null; slides?: Slide[]; onChange: () => void; onTell: () => void;
  onSaved?: () => void };   // story 1529 (board LF-NOKITCHEN-Away): a customer with saved addresses can go to one from here

// Story 1129 (board NK-L2): the co-founder's letter. Its words live in lib/founderLetter.ts, one list for the screen and for the shared text.
// Story 1563: the letter goes as a picture. Can this phone share a picture file at all? Asked with an empty file, before the drawing code is fetched.
function canShareFile() {
  try { return typeof navigator.share === "function" && !!navigator.canShare?.({ files: [new File([], "goserve-note.png", { type: "image/png" })] }); } catch { return false; }
}
/** The whole letter as one PNG at 2x, in the letter's own width. In the picture only: no links line (a picture cannot be tapped),
 *  the site's address printed 24 px under the signature, and the picture ends 24 px under that line. The drawing code is fetched only here. */
async function letterPicture(node: HTMLElement) {
  const { domToBlob } = await import("modern-screenshot");
  await document.fonts.ready;
  const sign = node.querySelector(".ui-founder-sign"), foot = node.querySelector(".ui-founder-foot");
  if (!sign || !foot) throw new Error("the letter is not on the screen");
  const png = await domToBlob(node, {
    scale: 2,
    height: Math.ceil(sign.getBoundingClientRect().bottom - node.getBoundingClientRect().top + 24 + parseFloat(getComputedStyle(foot).lineHeight) + 24),   // measured, not the slip's height on the screen
    filter: (n) => !(n instanceof HTMLButtonElement || (n instanceof HTMLElement && n.classList.contains("ui-founder-links"))),
    onCloneEachNode: (n) => {   // the copy carries each part's size on the screen: the address line is shown, and the box that lost a child fits its content again
      if (!(n instanceof HTMLElement)) return;
      if (n.classList.contains("ui-founder-foot")) n.style.display = "block";
      if (n.classList.contains("ui-founder-by")) n.style.height = "auto";
    },
  });
  return new File([png], "goserve-note.png", { type: "image/png" });
}

function FounderNote({ place, offerPaise, onChange }: { place: string; offerPaise: number | null; onChange: () => void }) {
  const [copied, setCopied] = useState(false);
  const [again, setAgain] = useState(false);   // the phone refused the file and the text: say so, the next tap tries again
  const [busy, setBusy] = useState(false);
  const letter = useRef<HTMLDivElement>(null);
  const making = useRef<Promise<File | null> | null>(null);   // the picture while it is made
  const picture = useRef<File | null>(null);                  // the picture once it is ready
  // The picture is made when the letter shows, not at the tap: an iPhone opens the share sheet only inside the tap itself, and a wait would lose it.
  useEffect(() => {
    let live = true;
    picture.current = null;
    making.current = letter.current && canShareFile()
      ? letterPicture(letter.current).then((file) => { if (live) picture.current = file; return live ? file : null; }, () => { if (live) making.current = null; return null; })
      : null;
    return () => { live = false; };
  }, [place, offerPaise]);

  const { off, paras } = letterParas(place, offerPaise);
  async function share() {
    setAgain(false);
    const text = letterText(place, offerPaise);
    try {
      if (typeof navigator.share !== "function") { await navigator.clipboard.writeText(text); setCopied(true); return; }
      let file = picture.current;
      if (!file && making.current) {   // tapped before the picture is ready: wait for it, 5 seconds at most
        setBusy(true);
        file = await Promise.race([making.current, new Promise<null>((done) => setTimeout(done, 5000, null))]);
      }
      if (file) {
        try { await navigator.share({ files: [file] }); return; }
        catch (e) { if (e instanceof Error && e.name === "AbortError") return; }   // any other refusal of the file: the text goes
      }
      await navigator.share({ title: "A note from GoServe", text });   // the site's address is the text's last line
    } catch (e) { if (!(e instanceof Error && e.name === "AbortError")) setAgain(true); }   // a closed share sheet is not an error
    finally { setBusy(false); }
  }
  return (
    <main className="ui-page ui-letter-page">
      <div className="ui-page-top" aria-hidden="true" style={{ height: 210 }} />
      <div className="ui-letter-scroll">
        <div ref={letter} className="ui-letter" role="group" aria-label={KICKER}>
          <p className="ui-letter-kicker">{KICKER}</p>
          <div className="ui-founder-top">
            <i className="ui-letter-pin"><img src="/brand/pin-mark-day.png" alt="" width={25} height={36} /></i>   {/* the GoServe pin, the app's own file in its own green; on white in Night too */}
            <h1><span>{TITLE[0]}</span> <span>{TITLE[1]}</span></h1>
          </div>
          <div className="ui-founder-text">
            {paras.map((p) => p.includes(off) ? <p key={p}>{p.split(off)[0]}<b>{off}</b>{p.split(off)[1]}</p> : <p key={p}>{p}</p>)}
            <div className="ui-founder-pause" aria-hidden="true" />
            <p>{RULE}</p>
            <p className="ui-founder-motto"><b>{MOTTO[0]}</b><br />{MOTTO[1]}</p>
          </div>
          <div className="ui-founder-by">
            <p className="ui-founder-sign">{SIGN}</p>
            <p className="ui-founder-links"><a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn</a> · <a href={SITE} target="_blank" rel="noreferrer">justgoserve.com</a></p>
          </div>
          <p className="ui-founder-foot" hidden>justgoserve.com</p>   {/* story 1563: printed on the shared picture only */}
        </div>
      </div>
      <div className="ui-page-foot">
        {(copied || again) && <p role="status" className="ui-ask-line">{again ? "Could not share. Tap Share again." : "Copied. Paste it anywhere."}</p>}
        <Pair label="Your letter" parts={[{ icon: "pin", word: "Change", say: "Change location", onClick: onChange }, { icon: "share", word: "Share", say: "Share this note", kind: "main", busy, onClick: () => void share() }]} />
      </div>
    </main>
  );
}

export function NoKitchen({ address, pin, ask, error, offerPaise, slides, onChange, onTell, onSaved }: Props) {
  const place = cardWords(address.trim() || null);
  if (ask === "done") return <FounderNote place={letterPlace(address, pin ?? null)} offerPaise={offerPaise} onChange={onChange} />;
  const change: Part = { icon: "pin", word: "Change", say: "Change location", onClick: onChange };
  const tell: Part = { icon: "bell", word: "Tell me", say: "Tell me when you come here", kind: "main", busy: ask === "busy", onClick: onTell };
  return (
    <main className="ui-page ui-nk">
      <section className="ui-nk-place" aria-label="Your place"><p><Icon name="pin" />{place.name}</p>{place.rest && <small>{place.rest}</small>}</section>
      <div className="ui-nk-photo"><div className="ui-nk-top" aria-hidden="true" data-open-top="" /><Reel slides={slides} cap={<h1 className="ui-nk-cap">We don't reach here yet</h1>} /></div>
      <p role={error ? "alert" : undefined} className="ui-nk-line">{error}</p>
      <Pair label="What now" parts={onSaved ? [{ icon: "book", word: "Saved", say: "Deliver to a saved address", onClick: onSaved }, tell, change] : [change, tell]} />
    </main>
  );
}
