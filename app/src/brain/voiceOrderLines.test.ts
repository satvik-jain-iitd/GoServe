import { test } from "node:test";
import assert from "node:assert/strict";
import { voiceCancelLine, voiceNewOrderLine, type VoiceTicket } from "./voiceOrderLines";
import { voiceLineProblem } from "./voiceLine";
import { VOICE_PARAMS } from "./voice.params";

const at = (hm: string, d = "12") => new Date(`2026-12-${d}T${hm}:00+05:30`).toISOString();
const ticket = (items: VoiceTicket["items"]): VoiceTicket => ({ orderId: "o1", ticketNo: "1043", items });
const two = ticket([{ name: "Dal Tadka", quantity: 2 }, { name: "Roti", quantity: 3 }]);

test("a new order says each dish and its count", () => {
  assert.deepEqual(voiceNewOrderLine(two, at("12:00"), VOICE_PARAMS), { kind: "new_order", key: "new_order:o1", text: "Naya order 1043: 2 Dal Tadka, 3 Roti", madeAt: at("12:00"), orderId: "o1" });
});

test("a long order names 3 dishes and counts the rest", () => {
  const nine = ticket(Array.from({ length: 9 }, (_, i) => ({ name: `D${i + 1}`, quantity: 1 })));
  assert.equal(voiceNewOrderLine(nine, at("12:00"), VOICE_PARAMS).text, "Naya order 1043: 1 D1, 1 D2, 1 D3 aur 6 aur");
  assert.equal(voiceNewOrderLine(ticket(nine.items.slice(0, 3)), at("12:00"), VOICE_PARAMS).text, "Naya order 1043: 1 D1, 1 D2, 1 D3");
});

test("a cancel says stop cooking", () => {
  assert.deepEqual(voiceCancelLine(ticket([]), at("12:05")), { kind: "cancelled", key: "cancelled:o1", text: "Order 1043 cancel. Cooking band karo.", madeAt: at("12:05"), orderId: "o1" });
});

test("no personal field can enter", () => {
  const t = { ...two, customerName: "A", customerPhone: "9999999999", address: "12 MG Road" } as never;
  for (const l of [voiceNewOrderLine(t, at("12:00"), VOICE_PARAMS), voiceCancelLine(t, at("12:05"))]) {
    assert.ok(!l.text.includes("A ") && !l.text.includes("9999") && !l.text.includes("MG Road"));
    assert.deepEqual(Object.keys(l).sort(), ["key", "kind", "madeAt", "orderId", "text"]);
  }
});

test("each line passes the line check", () => {
  assert.equal(voiceLineProblem(voiceNewOrderLine(two, at("12:00"), VOICE_PARAMS), VOICE_PARAMS), null);
  assert.equal(voiceLineProblem(voiceCancelLine(two, at("12:05")), VOICE_PARAMS), null);
});
