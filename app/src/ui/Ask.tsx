// Design review, CR-0079: one shape for every question of the way in (the number, the code, alerts, the place, finding the kitchen, email). The title stands on
// the coloured top, a photo of the food stands on it, the answer is under it at the thumb. Nothing jumps between two steps: the title, the photo's top and the
// button keep their places. While the keyboard is up the page takes the room above it (sheetFit), so only the photo gets shorter.
import type { PointerEventHandler, ReactNode, Ref } from "react";
import { Rider } from "./icons";
import { useSheetFit } from "./index";

export type Food = "tadka" | "roti" | "dal" | "tray";
const CROP: Record<Food, string> = { tadka: "50% 50%", roti: "50% 62%", tray: "50% 50%", dal: "42% 60%" };
export const foodUrl = (f: Food) => `/food/${f}.webp`;

/** The photo box. The picture itself keeps one size on every step and only its crop changes, so it never seems to zoom when the box gets shorter. */
export function FoodPhoto({ food, deep, shade, children }: { food: Food; deep?: boolean; shade?: string; children?: ReactNode }) {   // deep: on a short phone the picture stays large and is cropped (alerts and the place, where something stands on it)
  return (
    <div className={deep ? "ui-food deep" : "ui-food"} aria-hidden="true" data-open-photo="">
      <img src={foodUrl(food)} alt="" style={{ objectPosition: CROP[food] }} />
      {shade && <div className="ui-food-shade" style={{ background: shade }} />}
      {children}
    </div>
  );
}

// Card CR-0149: one short line, always right above what helps. Walnut when what was typed is wrong, plain ink for the network and for news.
export function Line({ text, wrong, news }: { text: string | null | undefined; wrong?: boolean; news?: boolean }) {
  return text ? <p role={news ? "status" : "alert"} className={`ui-ask-line${wrong ? " wrong" : ""}`}>{text}</p> : null;
}

type Props = { title: string; sub?: ReactNode; photo?: ReactNode; children: ReactNode; label?: string; look?: "welcome" | "staff"; busy?: boolean; onSubmit?: () => void; onBlank?: PointerEventHandler };
export function Ask({ title, sub, photo, children, label, look, busy, onSubmit, onBlank }: Props) {
  const fit = useSheetFit();
  const page = (
    <section className="ui-ask-in" aria-label={label} data-busy={busy ? "" : undefined}>
      <div className="ui-ask-top" aria-hidden="true" data-open-top="" />
      {photo ? <>
        <h1>{title}</h1>
        <p className="ui-ask-sub">{sub}</p>
        {photo}
      </> : <div className="ui-ask-head">   {/* CR-0192: no photo, so the answer stands at one height under the top and nothing moves for the keyboard */}
        <h1>{title}</h1>
        <p className="ui-ask-sub">{sub}</p>
      </div>}
      <div className="ui-ask-answer">{children}</div>
    </section>
  );
  return (
    <main ref={fit} className={`ui-ask${look ? ` ${look}` : ""}`} onPointerDown={onBlank}>
      {onSubmit ? <form noValidate onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>{page}</form> : page}
    </main>
  );
}

/** The rider on his straight line over the photo (CR-0082). in: he rides in and waits in the middle. on: he has ridden on, the kitchen is being found. out: he rides out. With reduce motion he stands. */
export function Ride({ how, ref }: { how: "in" | "on" | "out"; ref?: Ref<HTMLSpanElement> }) {
  return (
    <div className="ui-road">
      <svg className="ui-road-line" width="100%" height="2"><line x1="0" y1="1" x2="100%" y2="1" stroke="#fff" strokeOpacity="0.700" strokeWidth="2" strokeDasharray="10 8" /></svg>
      <span ref={ref} className={`ui-road-rider ${how}`}><Rider width={82} speed /></span>
    </div>
  );
}
