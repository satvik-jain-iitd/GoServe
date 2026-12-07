// Story 2003 (epic 2002, owner 7 Dec 2026): "Share feedback" opens the owner's Google Form with the order number filled. The name and the phone go
// only when known; the phone goes as its 10 digits, the way the app keeps it. The long docs.google.com link, never a short link.
import { capture, type EventName } from "./analytics";

export const FORM = "https://docs.google.com/forms/d/e/1FAIpQLSetNwlMpbkpmMl7bRo_RTiMGEnUkdiuDO0t8929cohyowEomA/viewform";
const FIELDS = { no: "entry.743334366", name: "entry.485428648", phone: "entry.1269065543" };

const tenDigits = (phone: string) => { const d = phone.replace(/\D/g, ""); return d.length === 12 && d.startsWith("91") ? d.slice(2) : d; };

export function formLink({ no, name, phone }: { no: string; name?: string | null; phone?: string | null }): string {
  const p = new URLSearchParams({ usp: "pp_url", [FIELDS.no]: no });
  if (name?.trim()) p.set(FIELDS.name, name.trim());
  if (phone && tenDigits(phone)) p.set(FIELDS.phone, tenDigits(phone));
  return `${FORM}?${p.toString().replace(/\+/g, "%20")}`;
}

export const formTapped = (count: (n: EventName) => void = capture) => count("feedback_form_opened");
