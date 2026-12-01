// Story 1896: what the Android order card gets in the FCM data map. Only strings; a field that is empty is left out; nothing about distance or a clock time.
import { assertEquals } from "jsr:@std/assert@1";
import { fcmData } from "./fcm.ts";

Deno.test("fcmData: every field the card draws, as strings", () => {
  assertEquals(
    fcmData({ title: "GoServe", body: "Your order is on the way.", status: "out_for_delivery", order_id: "o1", eta_min: 9, kitchen: "K", line: "Your order is on the way.", kitchen_phone: "9000000001", rider_phone: "9000000002" }),
    { title: "GoServe", body: "Your order is on the way.", status: "out_for_delivery", order_id: "o1", eta_min: "9", kitchen: "K", line: "Your order is on the way.", kitchen_phone: "9000000001", rider_phone: "9000000002" },
  );
});

Deno.test("fcmData: an empty or missing field is left out; minutes of zero are left out", () => {
  assertEquals(fcmData({ title: "t", body: "b", status: "placed", eta_min: 0, kitchen: "", rider_phone: null }), { title: "t", body: "b", status: "placed" });
});
