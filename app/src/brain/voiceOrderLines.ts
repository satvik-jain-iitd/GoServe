// 8-S03: the words for a new order and a cancelled order. Built from named fields only, never by spreading
// the ticket, so no customer name, phone or address can enter a line.
// The cancel words are the kitchen screen's own (apps/kitchen/src/screens/KitchenScreen.tsx:46); ticketNo is displayId first (:112).
// ponytail: a very long dish name could pass maxLineChars; the speaker checks each line with voiceLineProblem and skips a bad one.
import type { IsoTime } from "./time";
import type { VoiceLine } from "./voiceLine";
import type { VoiceParams } from "./voice.params";

/** The kitchen app maps an Order: ticketNo = displayId, as KitchenScreen ticketNo(). */
export type VoiceTicket = { orderId: string; ticketNo: string; items: { name: string; quantity: number }[] };

export function voiceNewOrderLine(t: VoiceTicket, at: IsoTime, params: VoiceParams): VoiceLine {
  const said = t.items.slice(0, params.dishesSpoken).map((i) => `${i.quantity} ${i.name}`).join(", ");
  const rest = t.items.length - params.dishesSpoken;
  const text = `Naya order ${t.ticketNo}: ${said}${rest > 0 ? ` aur ${rest} aur` : ""}`;
  return { kind: "new_order", key: `new_order:${t.orderId}`, text, madeAt: at, orderId: t.orderId };
}

export function voiceCancelLine(t: VoiceTicket, at: IsoTime): VoiceLine {
  return { kind: "cancelled", key: `cancelled:${t.orderId}`, text: `Order ${t.ticketNo} cancel. Cooking band karo.`, madeAt: at, orderId: t.orderId };
}
