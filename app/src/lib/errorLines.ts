import { openingHour } from "./area";

// Story #659 (copy audit A.4 and table L): the server's words never reach a customer's screen. Every refusal becomes one line of ours.
export const NOT_SAVED = "No internet. Connect and tap again.";   // a save that did not arrive: the sheet stays as it is
export const NO_INTERNET = "No internet. Check your internet and try again.";
export const NO_PRICE = "We could not get your price. Try again in a minute.";   // story 1766: the Bill reached the server and it gave no price
const GENERIC = "Something went wrong. Please try again.";
const BILL = "Something in the bill did not go through. Check it and try again.";
const NOT_PLACED = "Something went wrong. Your order was not placed and nothing was charged. Please try again.";   // story 1580: only for a fault we cannot name
const TRY_LATER = "We could not place your order. Nothing was charged. Try again in a minute.";
export const SIGN_IN_LINE = "Your sign-in ended. Sign in again to place your order.";
export const PRICE_CHANGED_LINE = "The price changed. Check the new total, then tap Place order.";   // with a quote the Bill shows the new total; without one the line still tells the way
// story 1580: every refusal the orders function and place_order_v3 can answer, each with its way out
const PLACE_LINES: Record<string, string> = {
  not_served: "We do not deliver to this place yet. Choose another address.",
  sign_in_first: "Sign in to place your order.",
  two_on_the_way: "Two orders are on the way. Place the next one when one has come.",
  way_closed: "Paying online is off right now. Choose another way to pay.",
  point_required: "Set your place on the map, then place the order.",
  invalid_address: "Add a delivery address.",
  empty_order: "Your bag is empty. Add a dish, then place the order.",
  sold_out: BILL, dish_sold_out: BILL, unknown_dish: BILL, invalid_quantity: BILL, unknown_option: BILL, option_group_max: BILL, option_group_min: BILL, option_unavailable: BILL, invalid_request: BILL,
  coupon_invalid: "That code is not valid. Remove it or pick another.",
  price_changed: PRICE_CHANGED_LINE,
  unauthorized: SIGN_IN_LINE,
  order_unavailable: TRY_LATER, quote_unavailable: TRY_LATER, internal_error: TRY_LATER,
};

export type CustomerAction = "place" | "feedback";

export function customerLine(action: CustomerAction, code: string, message: string, opensAt?: string | null, status?: number): string | null {
  if (code === "kill_switch") return "Orders are paused. Please try again soon.";
  if (code === "kitchen_closed") return opensAt ? `The kitchen closed just now. It opens at ${openingHour(opensAt)}.` : "The kitchen closed just now. Check back later.";
  if (code === "zone_closed") return "We are very busy right now. Please try again in a few minutes.";
  if (code === "slot_not_open") return "That time is gone. Look at the bill again.";   // CR-0147, part 7
  if (code === "instructions_too_long") return "Keep the note to 200 characters.";   // story #935
  if (code === "session_order_cap") return "That is the most orders one phone can place today.";
  if (action === "place") return PLACE_LINES[code] ?? (status === 401 ? SIGN_IN_LINE : status !== undefined && status >= 500 ? TRY_LATER : message === "The order is not valid." || message === "The order is missing something." ? BILL : NOT_PLACED);
  if (action === "feedback") return "Could not send the note. Try again.";
  if (code === "sold_out" || code === "dish_sold_out") return BILL;   // story #619: a dish went sold out; the Bill says which and offers the way out
  if (message === "The order is not valid." || message === "The order is missing something.") return BILL;
  return GENERIC;
}

// Story #904: the line matches the error. The cooking line only when the database says cannot_cancel; anything else (a dead network, an expired session) is the connection line.
// Story #1227: the line is true for the customer. cannot_cancel carries the status the order is in now (another phone may have cancelled it first).
export const cancelLine = (message?: string): string => {
  if (!message?.startsWith("cannot_cancel")) return "Could not reach GoServe. Check your connection and try again.";
  const now = message.split(":")[1]?.trim();
  if (now === "cancelled") return "This order is already cancelled.";
  if (now === "delivered") return "This order was already delivered.";
  return "Cooking has started, so it cannot be cancelled now.";
};
