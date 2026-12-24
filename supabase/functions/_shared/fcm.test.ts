// Story 1896: what the Android order card gets in the FCM data map. Only strings; a field that is empty is left out; nothing about distance or a clock time.
import { assertEquals } from "jsr:@std/assert@1";
import { fcmAndroid, fcmData } from "./fcm.ts";

Deno.test("fcmData: every field the card draws, as strings", () => {
  assertEquals(
    fcmData({ title: "GoServe", body: "Your order is on the way.", status: "out_for_delivery", order_id: "o1", eta_min: 9, kitchen: "K", line: "Your order is on the way.", kitchen_phone: "9000000001", rider_phone: "9000000002" }),
    { title: "GoServe", body: "Your order is on the way.", status: "out_for_delivery", order_id: "o1", eta_min: "9", kitchen: "K", line: "Your order is on the way.", kitchen_phone: "9000000001", rider_phone: "9000000002" },
  );
});

Deno.test("fcmData: an empty or missing field is left out; minutes of zero are left out", () => {
  assertEquals(fcmData({ title: "t", body: "b", status: "placed", eta_min: 0, kitchen: "", rider_phone: null }), { title: "t", body: "b", status: "placed" });
});

Deno.test("fcmData: whose number the button has, and a kitchen alert's kind and url", () => {
  assertEquals(fcmData({ title: "t", body: "b", status: "ready", rider_phone: "9000000009", call: "support" }), { title: "t", body: "b", status: "ready", rider_phone: "9000000009", call: "support" });
  assertEquals(fcmData({ title: "GoServe Kitchen", body: "New order #00000000 · 3 items", kind: "kitchen_alert", status: "new", order_id: "o1", url: "/kitchen/" }),
    { title: "GoServe Kitchen", body: "New order #00000000 · 3 items", kind: "kitchen_alert", status: "new", order_id: "o1", url: "/kitchen/" });
});

// 24 Dec: an old step must never come after Delivered. One collapse key per order: FCM keeps only the newest message for a phone that is off.
Deno.test("fcmAndroid: every step of one order shares one key, two orders never do, a kitchen alert has none", () => {
  const key = (o: Partial<Parameters<typeof fcmAndroid>[0]>) => fcmAndroid({ title: "t", body: "b", ...o }).collapse_key;
  assertEquals(key({ order_id: "o1", status: "ready" }), key({ order_id: "o1", status: "delivered" }));
  assertEquals(key({ order_id: "o1", status: "ready" }) === key({ order_id: "o2", status: "ready" }), false);
  assertEquals(key({ order_id: "o1", status: "new", kind: "kitchen_alert" }), undefined);   // FCM keeps four keys a phone: with keys, the fifth waiting order would be lost
  assertEquals(key({ status: "ready" }), undefined);
});

Deno.test("fcmAndroid: always high priority; a step waits an hour, the end 8 hours, a kitchen's ring 10 minutes", () => {
  const m = { title: "t", body: "b", order_id: "o1" };
  assertEquals(fcmAndroid({ ...m, status: "out_for_delivery" }), { priority: "HIGH", ttl: "3600s", collapse_key: "o1" });
  assertEquals([fcmAndroid({ ...m, status: "delivered" }).ttl, fcmAndroid({ ...m, status: "cancelled" }).ttl], ["28800s", "28800s"]);
  assertEquals(fcmAndroid({ ...m, status: "new", kind: "kitchen_alert" }).ttl, "600s");
});
