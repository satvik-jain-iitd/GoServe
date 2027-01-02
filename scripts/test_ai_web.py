# Stage 9: what the web adds to the AI part (supabase/ai/*.sql): the reasons, the orders we could not take, where to open next, the kitchen's day ahead and its count.
# They stand outside supabase/migrations on purpose (supabase/ai/README.md), so these checks run only where scripts/ai_sql.sh was laid on. Every check ends in ROLLBACK.
import json, unittest
from test_schema import TOKEN, sql
from test_order_tracking import CUST, K, O, OTHER, RIDER
from test_notices import ADM, COOK, D1, D2, O2, O3, R2, ask, go, order, run

ON = bool(TOKEN) and sql("select to_regprocedure('admin_next_v1()') is not null as x")[0]["x"]
DAY = "(now() at time zone 'Asia/Kolkata')::date"
CHOICE = lambda who: f"insert into consent_lines (user_id, role, purpose, given, notice_version) values ('{who}', 'customer', 'P4', false, 'test')"
LOST = lambda kind, stage, who=CUST, pin="null", dishes="[]", kitchen=f"'{K}'", at="now()": f"insert into lost_demand (user_id, kind, stage, kitchen_id, dishes, pin, at) values ('{who}', '{kind}', '{stage}', {kitchen}, '{dishes}', {pin}, {at})"
MISSED = ask(ADM, f"admin_missed_v1({DAY} - 6, {DAY})")
DAYAI = ask(ADM, f"admin_ai_day_v1({DAY})")
NEXT = ask(ADM, "admin_next_v1()")
KIT = lambda who=COOK: ask(who, f"kitchen_ai_v1('{K}')")
SAVE = lambda rows, who=COOK: ask(who, f"kitchen_left_save_v1('{K}', '{json.dumps(rows)}')")
ROW = lambda dish, cooked, left, went=None: {"dish": dish, "cooked": cooked, "left": left, "went": went}
AT = lambda days, hour, o: f"update orders set created_at = (({DAY} - {days})::timestamp + interval '{hour} hours') at time zone 'Asia/Kolkata' where id = '{o}'"
EV = lambda name, m: f"insert into order_events (order_id, kitchen_id, session_id, event, actor, created_at) values ('{O}', '{K}', '{CUST}', '{name}', 'x', now() - interval '{m} minutes')"   # the taps write these; here the order moves without one
CODES = "(select coalesce(jsonb_agg(jsonb_build_array(by_role, code, words) order by id), '[]') from stop_reasons) as n"


@unittest.skipUnless(ON, "the AI part is not on this database")
class Reasons(unittest.TestCase):
    def test_every_hand_that_ends_an_order_leaves_one_reason_and_nobody_is_asked_twice(self):
        end = lambda by, code: run(order(), f"update orders set status = 'cancelled', cancelled_by = '{by}', cancel_code = '{code}' where id = '{O}'", final=CODES)["n"]
        self.assertEqual(end("kitchen", "sold_out"), [["kitchen", "dish_finished", "sold_out"]])
        self.assertEqual(end("kitchen", "no_power"), [["kitchen", "kitchen_problem", "no_power"]])
        self.assertEqual(end("admin", "cannot_cook"), [["admin", "kitchen_cannot_cook", "cannot_cook"]])
        self.assertEqual(end("admin", "twice"), [["admin", "ordered_by_mistake", "twice"]])

    def test_the_customer_may_say_it_later_and_change_it(self):
        words = lambda w: f"insert into order_words (order_id, about, reasons) values ('{O}', 'cancel', array['{w}']) on conflict (order_id, about) do update set reasons = excluded.reasons"
        gone = [order(), f"update orders set status = 'cancelled', cancelled_by = 'customer' where id = '{O}'"]
        self.assertEqual(run(gone, final=CODES)["n"], [])
        self.assertEqual(run(gone, words("too_long"), final=CODES)["n"], [["customer", "too_slow", "too_long"]])
        self.assertEqual(run(gone, words("too_long"), words("mistake"), final=CODES)["n"], [["customer", "ordered_by_mistake", "mistake"]])

    def test_an_order_ends_even_when_its_reason_cannot_be_kept(self):
        r = run(order(), "alter table stop_reasons add constraint never check (false) not valid", f"update orders set status = 'cancelled', cancelled_by = 'kitchen', cancel_code = 'closing' where id = '{O}'", final=f"(select status from orders where id = '{O}') as n")
        self.assertEqual(r["n"], "cancelled")


@unittest.skipUnless(ON, "the AI part is not on this database")
class Missed(unittest.TestCase):
    def test_a_line_from_the_customers_own_phone_reaches_the_page_without_his_name(self):
        r = run(ask(CUST, f"lost_demand_add_v1('sold_out', 'bill', '{K}', '[{{\"id\": \"{D1}\", \"qty\": 2}}]', '119999')"), MISSED)["rs"]
        self.assertTrue(r[0]["ok"], r)
        l = r[1]["lines"]
        self.assertEqual([(x["kind"], x["stage"], x["kitchenId"], x["dishes"], x["pin"]) for x in l], [("sold_out", "bill", K, [{"id": D1, "qty": 2}], "119999")])
        self.assertEqual(r[1]["dishes"], {D1: "Veg thali"})
        self.assertNotIn(CUST, json.dumps(r[1]))

    def test_an_order_soon_after_is_in_the_answer_so_that_it_does_not_count_as_lost(self):
        r = run(LOST("kitchen_closed", "ask"), order(), MISSED)["rs"][0]
        self.assertEqual([(o["kitchenId"], sorted(o["dishIds"])) for o in r["orders"]], [(K, sorted([D1, D2]))])
        self.assertEqual(r["orders"][0]["who"], r["lines"][0]["who"])

    def test_who_switched_off_learn_from_my_orders_leaves_no_line(self):
        r = run(CHOICE(CUST), LOST("not_served", "look"), LOST("not_served", "look", OTHER), MISSED, final="(select count(*) from lost_demand) as n, (select jsonb_agg(r order by i) from res) as rs")
        self.assertEqual((r["n"], len(r["rs"][0]["lines"])), (1, 1))
        r = run(LOST("not_served", "look"), CHOICE(CUST), MISSED)["rs"][0]
        self.assertEqual(r["lines"], [])

    def test_only_the_admin_reads_any_of_it(self):
        for call in (f"admin_missed_v1({DAY}, {DAY})", f"admin_ai_day_v1({DAY})", "admin_next_v1()", "candidate_place_remove_v1(gen_random_uuid())"):
            for who in (CUST, COOK, RIDER):
                with self.assertRaisesRegex(Exception, "not_admin", msg=call):
                    run(ask(who, call))

    def test_more_than_two_months_is_refused(self):
        with self.assertRaisesRegex(Exception, "invalid_days"):
            run(ask(ADM, f"admin_missed_v1({DAY} - 90, {DAY})"))


@unittest.skipUnless(ON, "the AI part is not on this database")
class Day(unittest.TestCase):
    def test_why_orders_ended_and_who_said_it(self):
        cancel = lambda o, by, code: f"update orders set status = 'cancelled', cancelled_by = {by}, cancel_code = {code} where id = '{o}'"
        r = run(order(), order(O2), order(O3), cancel(O, "'kitchen'", "'sold_out'"), cancel(O2, "'kitchen'", "'sold_out'"), cancel(O3, "'customer'", "null"), DAYAI)["rs"][0]
        self.assertEqual(r["ended"], [{"who": "kitchen", "why": "sold_out", "n": 2}, {"who": "customer", "why": "unsaid", "n": 1}])

    def test_a_rider_out_of_sight_for_five_minutes_on_a_trip_is_named_with_his_longest_gap(self):
        ping = lambda m: f"insert into rider_pings (user_id, lat, lng, at) values ('{RIDER}', 28.6, 77.2, now() - interval '{m} minutes')"
        trip = [order(), go("accepted", "preparing", "ready+", "out_for_delivery", "delivered"), "delete from rider_pings", EV("order.picked_up", 30), EV("order.delivered", 5), AT(0, 0, O).replace("interval '0 hours'", "(now() at time zone 'Asia/Kolkata')::time")]
        near = [ping(m) for m in range(6, 30, 2)]
        self.assertEqual(run(trip, near, DAYAI)["rs"][0]["dark"], [])
        r = run(trip, [ping(m) for m in (28, 26, 24, 10, 8, 6)], DAYAI)["rs"][0]["dark"]
        self.assertEqual([(x["rider_id"], x["name"]) for x in r], [(RIDER, "Rahul Sharma")])

    def test_an_order_without_a_ready_tap_is_counted_for_its_kitchen(self):
        gone = [order(), go("accepted", "preparing", "ready+", "out_for_delivery", "delivered")]
        self.assertEqual(run(gone, EV("order.ready", 9), DAYAI)["rs"][0]["no_ready"], [])
        self.assertEqual(run(gone, DAYAI)["rs"][0]["no_ready"], [{"kitchen_id": K, "kitchen": "Hauz Khas Kitchen", "n": 1}])


@unittest.skipUnless(ON, "the AI part is not on this database")
class Next(unittest.TestCase):
    def test_a_place_is_added_scored_from_the_people_who_waited_and_taken_away_again(self):
        pin = "insert into pincodes (pin, lat, lng) values ('119998', 28.7, 77.3) on conflict do nothing"
        want = f"insert into area_requests (user_id, pin, created_at) values ('{CUST}', '119998', now() - interval '90 days')"
        add = ask(ADM, "candidate_place_add_v1('Shop in Sector 62', 28.62, 77.37, 2800000, null)")
        r = run("delete from candidate_places", "delete from area_requests", pin, want, add, NEXT)["rs"]
        self.assertTrue(r[0]["ok"], r)
        self.assertEqual([(p["name"], p["rentPaise"]) for p in r[1]["places"]], [("Shop in Sector 62", 2800000)])
        self.assertEqual((r[1]["waiting"], r[1]["centres"].get("119998")), ({"119998": 1}, {"lat": 28.7, "lng": 77.3}), "who waited longer than the 60 days is still on the map, so that he can be told")
        far = lambda who, lat: f"insert into area_requests (user_id, pin, lat, lng) values ('{who}', '201309', {lat}, 77.3612)"
        r = run("delete from area_requests", far(CUST, 28.6237), far(OTHER, 28.6275), NEXT)["rs"][0]["centres"]
        self.assertEqual(r["201309"], {"lat": 28.63, "lng": 77.36}, "a pin our list does not know stands where the people are, never at one's door")
        own = f"insert into candidate_places (id, name, lat, lng, rent_paise) values ('{O}', 'Shop', 28.6, 77.3, 100)"
        gone = run("delete from candidate_places", own, NEXT, ask(ADM, f"candidate_place_remove_v1('{O}')"), NEXT)["rs"]
        self.assertEqual((len(gone[0]["places"]), gone[1]["ok"], gone[2]["places"]), (1, True, []))


@unittest.skipUnless(ON, "the AI part is not on this database")
class KitchenDay(unittest.TestCase):
    def test_only_the_same_weekdays_are_read_and_today_is_what_was_sold(self):
        r = run(order(), AT(7, 13, O), order(O2), AT(6, 13, O2), order(O3), f"update orders set status = 'accepted' where id = '{O3}'", KIT())["rs"][0]
        self.assertEqual([k[-3:] for k in r["orders"]], ["T13"], r)
        self.assertEqual({k: list(v.values()) for k, v in r["dishes"].items()}, {D1: [2], D2: [1]})
        self.assertEqual(r["sold"], {D1: 2, D2: 1})

    def test_who_switched_off_learning_is_not_in_the_guess(self):
        self.assertEqual(run(CHOICE(CUST), order(), AT(7, 13, O), KIT())["rs"][0]["orders"], {})

    def test_nobody_reads_or_counts_for_another_kitchen(self):
        for who in (CUST, RIDER):
            with self.assertRaisesRegex(Exception, "not_staff"):
                run(KIT(who))
            self.assertEqual(run(SAVE([ROW(D1, 5, 1, "thrown")], who))["rs"][0]["error"], "not_allowed")

    def test_the_count_is_saved_and_a_correction_takes_its_place(self):
        r = run(SAVE([ROW(D1, 20, 3, "staff_meal"), ROW(D2, 8, 0)]), KIT(), SAVE([ROW(D1, 20, 2, "thrown"), ROW(D2, 8, 0)]), KIT(), DAYAI)["rs"]
        one = lambda x: sorted((c["dish"], c["cooked"], c["left"], c["went"]) for c in x["counts"])
        self.assertEqual(one(r[1]), [(D1, 20, 3, "staff_meal"), (D2, 8, 0, None)], r)
        self.assertEqual(one(r[3]), [(D1, 20, 2, "thrown"), (D2, 8, 0, None)])
        self.assertEqual((r[4]["plates"], r[4]["left"]), (28, 2))

    def test_what_was_kept_yesterday_may_be_left_today_and_nothing_more(self):
        kept = f"insert into dish_day_counts (kitchen_id, day, dish_id, dish_name, cooked, left_over, went, by_user) values ('{K}', {DAY} - 1, '{D1}', 'Veg thali', 10, 4, 'kept', '{COOK}')"
        self.assertEqual(run(kept, KIT())["rs"][0]["kept"], {D1: 4})
        self.assertTrue(run(kept, SAVE([ROW(D1, 0, 4, "thrown")]))["rs"][0]["ok"])
        self.assertEqual(run(kept, SAVE([ROW(D1, 0, 5, "thrown")]))["rs"][0]["error"], "invalid_count")

    def test_a_dish_picked_from_the_menu_that_never_sold_is_saved(self):   # CR-0195
        r = run("delete from dish_day_counts", SAVE([ROW(D2, 3, 3, "thrown"), ROW(D1, 0, 0)]), KIT())["rs"]
        self.assertTrue(r[0]["ok"], r)
        self.assertEqual(sorted((c["dish"], c["cooked"], c["left"], c["went"]) for c in r[1]["counts"]), [(D1, 0, 0, None), (D2, 3, 3, "thrown")])

    def test_a_wrong_line_saves_nothing_at_all(self):
        n = "(select count(*) from dish_day_counts) as n, (select jsonb_agg(r order by i) from res) as rs"
        for bad in (ROW(D1, 2, 3, "thrown"), ROW(D1, 5, 1), ROW(D1, -1, 0), ROW("00000000-0000-0000-0000-0000000000dd", 5, 0), ROW(D1, 5, 1, "sold")):
            r = run("delete from dish_day_counts", SAVE([ROW(D2, 8, 0), bad]), final=n)
            self.assertEqual((r["n"], r["rs"][0]["error"]), (0, "invalid_count"), bad)


MENU = ask(ADM, f"admin_menu_ai_v1('{K}')")
DAILY = "update orders set status = 'delivered', delivered_at = now() where status <> 'cancelled'"
RATED = lambda o, n, reasons="{}", dishes="{}": [f"insert into order_ratings (order_id, kitchen_id, food_score) values ('{o}', '{K}', {n})", f"insert into order_words (order_id, about, reasons, dishes) values ('{o}', 'food', '{reasons}', '{dishes}')"]


@unittest.skipUnless(ON, "the AI part is not on this database")
class Dish(unittest.TestCase):
    def test_what_a_dish_sold_who_liked_it_and_what_was_said_of_it(self):
        r = run(order(), order(O2), order(O3), go("accepted", "preparing", "ready+", "out_for_delivery", "delivered"), RATED(O, 5), RATED(O2, 2, "{cold}", "{%s}" % D2), RATED(O3, 2, "{taste}"), MENU)["rs"][0]
        self.assertEqual(sorted((l["dish"], l["price"], l["n"]) for l in r["lines"]), [(D1, 14000, 6), (D2, 12000, 3)])
        self.assertEqual(r["likes"], {D1: {"yes": 1, "of": 2}, D2: {"yes": 1, "of": 3}}, "the dish he did not point at is not blamed")
        self.assertEqual(r["said"], [{"dish": D2, "reason": "cold", "n": 1}], "two dishes and none named: nobody knows which one")
        self.assertNotIn(CUST, json.dumps(r))

    def test_a_cost_counts_from_today_and_the_same_cost_writes_nothing(self):
        n = f"(select jsonb_agg(cost_paise order by id) from dish_costs where dish_id = '{D1}') as n, (select jsonb_agg(r order by i) from res) as rs"
        save = lambda cost, who=ADM: ask(who, f"dish_ai_save_v1('{D1}', {cost})")
        self.assertEqual(run(save(7800), save(7800), save(8000), final=n)["n"], [7800, 8000])
        self.assertEqual([x.get("error") for x in run(save(0), save(7800, COOK), ask(ADM, "dish_ai_save_v1(gen_random_uuid(), 100)"))["rs"]], ["bad_cost", "not_allowed", "not_found"])

    def test_how_it_is_cooked_is_kept_whole_and_reaches_the_kitchen(self):
        card = lambda c, who=ADM: ask(who, f"dish_ai_save_v1('{D1}', null, '{json.dumps(c)}')")
        full = {"mode": "batch", "full_pot": 12, "small_pot": 4, "cook_min": 45, "hold_min": 90}
        r = run(card(full), KIT(), card({"mode": "to_order"}), KIT())["rs"]
        self.assertEqual({k: r[1]["cards"][0][k] for k in ("mode", "portionsPerBatch", "smallestBatch", "cookMin", "holdMin")}, {"mode": "batch", "portionsPerBatch": 12, "smallestBatch": 4, "cookMin": 45, "holdMin": 90}, r)
        self.assertEqual((r[3]["cards"][0]["mode"], r[3]["cards"][0]["portionsPerBatch"]), ("to_order", None))
        for bad in ({**full, "small_pot": 13}, {**full, "hold_min": 0}, {"mode": "batch"}, {"mode": "x"}):
            self.assertEqual(run(card(bad))["rs"][0]["error"], "bad_card", bad)
        self.assertEqual(run(card(full, COOK))["rs"][0]["error"], "not_allowed")


@unittest.skipUnless(ON, "the AI part is not on this database")
class City(unittest.TestCase):
    PIN = (28.6200, 77.3600)
    def door(self, o, lat, days=1, who=CUST):
        fix = json.dumps([{"at": "2026-12-01T10:00:00Z", "lat": lat, "lng": 77.36}])
        return [f"update orders set drop_lat = 28.6200, drop_lng = 77.3600 where id = '{o}'", f"insert into door_rows (order_id, pin_lat, pin_lng, fixes, delivered_at) values ('{o}', 28.6200, 77.3600, '{fix}', now() - interval '{days} days')"]

    def test_three_deliveries_far_from_the_pin_come_up_and_an_answer_ends_it(self):
        pins, near = ask(ADM, "admin_pins_v1()"), 28.62108   # 120 m
        three = [order(), order(O2), order(O3), self.door(O, near), self.door(O2, near, 2), self.door(O3, near, 3)]
        r = run(three, pins, ask(ADM, f"door_spot_set_v1('{O}', true, {near}, 77.36)"), pins)["rs"]
        self.assertEqual((len(r[0]), r[0][0]["name"], r[0][0]["kitchen"], r[1]["ok"], r[2]), (3, "Asha", "Hauz Khas Kitchen", True, []), r)
        self.assertNotIn(CUST, json.dumps(r[0]))
        self.assertEqual(run([order(), order(O2), order(O3), self.door(O, near), self.door(O2, near, 2), self.door(O3, 28.62, 3)], pins)["rs"][0], [], "two are not enough")
        self.assertEqual(run(three, ask(ADM, f"door_spot_set_v1('{O}', false)"), pins)["rs"][1], [], "Leave it is an answer too")

    def test_the_rider_is_sent_to_the_spot_only_for_his_own_live_order_at_that_door(self):
        spots = lambda who=RIDER: ask(who, "rider_spots_v1()")
        base = [order(), self.door(O, 28.62108), order(O2), f"update orders set drop_lat = 28.6200, drop_lng = 77.3600 where id = '{O2}'", go("accepted", "preparing", "ready+", o=O2)]
        use = ask(ADM, f"door_spot_set_v1('{O}', true, 28.62108, 77.36)")
        r = run(base, spots(), use, spots(), spots(R2), ask(ADM, f"door_spot_set_v1('{O}', false)"), spots())["rs"]
        self.assertEqual((r[0], r[2], r[3], r[5]), ({}, {O2: {"lat": 28.62108, "lng": 77.36}}, {}, {}), r)
        moved = f"update orders set drop_lat = 28.6300 where id = '{O2}'"
        self.assertEqual(run(base, moved, use, spots())["rs"][1], {}, "another door of the same customer keeps its own pin")

    def test_a_spot_far_away_and_a_stranger_are_refused(self):
        far = lambda who, lat: ask(who, f"door_spot_set_v1('{O}', true, {lat}, 77.36)")
        r = run(order(), self.door(O, 28.62108), far(ADM, 28.70), far(COOK, 28.62108))["rs"]
        self.assertEqual([x["error"] for x in r], ["bad_spot", "not_allowed"])

    def test_the_spot_and_the_missed_lines_go_with_the_account(self):
        n = "(select (select count(*) from door_spots) + (select count(*) from lost_demand)) as n"
        self.assertEqual(run(LOST("not_served", "look", OTHER), f"insert into door_spots (session_id, pin_lat, pin_lng, used) values ('{OTHER}', 1, 1, false)", f"delete from auth.users where id = '{OTHER}'", final=n)["n"], 0)

    def test_worth_a_look_sees_what_was_before_and_only_the_admin_reads_it(self):
        risk = lambda who=ADM: ask(who, f"admin_risk_v1('{O2}')")
        r = run(order(O2), risk())["rs"][0]
        self.assertEqual((r["firstOrder"], r["billRs"], r["payAtDoor"], r["pastRefused"]), (True, 345, True, 0))
        r = run(order(), f"update orders set status = 'cancelled', refuse_code = 'refused', created_at = now() - interval '3 days' where id = '{O}'", order(O2), risk())["rs"][0]
        self.assertEqual((r["firstOrder"], r["pastRefused"]), (False, 1))
        with self.assertRaisesRegex(Exception, "not_admin"):
            run(order(O2), risk(COOK))

    def test_the_hours_of_every_kitchen_come_without_the_made_up_city(self):
        ridersai = ask(ADM, "admin_riders_ai_v1()")
        r = run(order(), AT(7, 20, O), ridersai)["rs"][0]
        self.assertEqual([list(v.values()) for v in r["orders"].values()], [[1]], r)
        self.assertEqual((r["trip_min"], run(order(), AT(7, 20, O), f"update kitchens set synthetic = true where id = '{K}'", ridersai)["rs"][0]["orders"]), (None, {}))


@unittest.skipUnless(ON, "the AI part is not on this database")
class Seats(unittest.TestCase):
    PAST = f"insert into orders (kitchen_id, session_id, client_order_key, items, total_paise, address, pin_code, status, created_at, delivered_at) select '{K}', 'x', 'p' || i, '[]', 100, 'x', '119999', 'delivered', now() - make_interval(days => 1 + i % 10), now() - make_interval(days => 1 + i % 10) + interval '28 minutes' from generate_series(1, 30) i"
    PROMISE = f"(select round(extract(epoch from promised_at - created_at) / 60) from orders where id = '{O}') as n"
    def test_the_model_promises_only_after_the_owners_yes_and_the_rule_stays_behind_it(self):
        yes = ask(ADM, f"set_decision_seat_v1('{K}', 'promise', 'decide', 'promise_p80@1', 0, 'yes')")
        rule = run(order(), final=self.PROMISE)["n"]
        self.assertEqual(run(self.PAST, order(), final=self.PROMISE)["n"], rule, "without a yes nothing changes")
        self.assertEqual(run(self.PAST, yes, order(), final=self.PROMISE)["n"], 30)
        self.assertEqual(run(yes, order(), final=self.PROMISE)["n"], rule, "too few orders at this hour")
        self.assertEqual(run(self.PAST, yes, ask(ADM, f"set_decision_seat_v1('{K}', 'promise', 'off', null, 0, null)"), order(), final=self.PROMISE)["n"], rule)

    def test_the_page_reads_the_seats_the_watcher_and_how_it_did(self):
        r = run(self.PAST, order(), go("accepted", "preparing", "ready+", "out_for_delivery", "delivered"), ask(ADM, f"admin_seats_v1('{K}')"))["rs"][0]
        l = [x for x in r["lines"] if x["kind"] == "promise" and x["shadow"]["chose"]["status"] == "ok"]
        self.assertEqual((r["seats"], "promise" in r["watching"], len(l) >= 1), ([], True, True), r)
        self.assertIn("tookMin", l[-1]["outcome"])
        with self.assertRaisesRegex(Exception, "not_admin"):
            run(ask(COOK, f"admin_seats_v1('{K}')"))


@unittest.skipUnless(ON, "the AI part is not on this database")
class Asleep(unittest.TestCase):
    """CR-0147: the photo of the packed food and tomorrow's shopping."""
    ON_ = lambda self, who=COOK: ask(who, f"kitchen_pack_on_v1('{K}')")
    PATH = f"pack/{K}/2026-12-25/{O}-a1.jpg"
    SAY = lambda self, path, who=COOK, o=O: ask(who, f"pack_say_v1('{o}', {repr(path) if path else 'null'}, 1600, 200000)")
    MINE = lambda self, who=CUST: ask(who, f"my_pack_photo_v1('{O}')")

    def crowd(self, n, bad):
        return [f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, pin_code, status) select ('00000000-0000-0000-0000-0000000d' || lpad(i::text, 4, '0'))::uuid, '{K}', 'x', 'm' || i, '[]', 100, 'x', '119999', 'delivered' from generate_series(1, {n}) i",
                f"insert into order_words (order_id, about, reasons) select ('00000000-0000-0000-0000-0000000d' || lpad(i::text, 4, '0'))::uuid, 'food', array['missing'] from generate_series(1, {bad}) i"]

    def test_the_photo_step_sleeps_until_things_are_often_missing_and_the_admin_comes_first(self):
        mode = lambda m: ask(ADM, f"set_pack_photo_mode_v1('{K}', '{m}', null)")
        self.assertEqual([run(x, self.ON_())["rs"][-1] for x in ([], self.crowd(20, 4), self.crowd(20, 5), self.crowd(120, 5))], [False, False, True, False])
        self.assertEqual((run(self.crowd(20, 5), mode("off"), self.ON_())["rs"][-1], run(mode("ask"), self.ON_())["rs"][-1], run(mode("ask"), self.ON_(CUST))["rs"][-1]), (False, True, False))

    def test_only_its_own_customer_sees_it_and_only_on_the_way(self):
        made = [order(), go("accepted", "preparing", "ready")]
        r = run(made, self.SAY(self.PATH), self.MINE(), self.MINE(OTHER))["rs"]
        self.assertEqual((r[0], r[1]["path"], r[2] if len(r) > 2 else None), ({"ok": True}, self.PATH, None))
        r = run(made, self.SAY(self.PATH), go("out_for_delivery", "delivered"), self.MINE())["rs"]
        self.assertEqual(r[1:], [None])

    def test_a_skip_is_a_line_without_a_photo_and_never_takes_one_away(self):
        n = "(select jsonb_agg(jsonb_build_array(skipped, path is null)) from order_photos) as n"
        made = [order(), go("accepted", "preparing")]
        self.assertEqual(run(made, self.SAY(None), final=n)["n"], [[True, True]])
        self.assertEqual(run(made, self.SAY(None), self.SAY(self.PATH), self.SAY(None), final=n)["n"], [[False, False]])

    def test_a_stranger_a_wrong_path_and_a_finished_order_are_refused(self):
        made = [order(), go("accepted", "preparing", "ready")]
        r = run(made, self.SAY(self.PATH, CUST), self.SAY("pack/x/y.jpg"), self.SAY(self.PATH.replace(O, O2)), go("out_for_delivery"), self.SAY(self.PATH))["rs"]
        self.assertEqual([x["error"] for x in r], ["not_allowed", "bad_path", "bad_path", "too_late"])

    def test_the_file_is_given_up_when_its_line_goes(self):
        gone = "(select jsonb_agg(name) from photo_leavings) as n"
        made = ["delete from photo_leavings", order(), go("accepted", "preparing", "ready"), self.SAY(self.PATH)]
        self.assertEqual(run(made, "update order_photos set taken_at = now() - interval '31 days'", "select ai_pack_prune()", final=gone)["n"], [self.PATH])
        self.assertIsNone(run(made, "select ai_pack_prune()", final=gone)["n"])

    BUY = lambda self, who=COOK: ask(who, f"kitchen_buy_v1('{K}')")
    THING = lambda self, item="Rice", unit="kg", pack="1", shop="Sharma Kirana", who=COOK: ask(who, f"kitchen_item_save_v1('{K}', '{item}', '{unit}', {pack}, '{shop}')")
    COUNT = lambda self, rows, who=COOK: ask(who, f"kitchen_count_save_v1('{K}', '{json.dumps(rows)}')")
    BOUGHT = lambda self, item="Rice", amount="6", unit="kg", paid=39000, shop="Sharma Kirana", who=COOK: ask(who, f"kitchen_bought_v1('{K}', '{item}', {amount}, '{unit}', {paid}, '{shop}')")

    def test_the_kitchen_types_in_what_it_buys_counts_it_and_buys_it(self):
        self.assertEqual([run(self.BUY())["rs"][0][x] for x in ("items", "shops", "counts", "buys")], [[], [], [], []])
        r = run(self.THING(), self.THING("  Green   chilli ", "g", "250", "Green Park Sabzi"), self.COUNT([{"item": "Rice", "amount": 2, "unit": "kg"}, {"item": "green chilli", "amount": 0.5, "unit": "kg"}, {"item": "Gone", "amount": 1, "unit": "kg"}]), self.BOUGHT(), self.BOUGHT(), order(), AT(6, 13, O), self.BUY())["rs"]
        self.assertEqual(r[:5], [{"ok": True}] * 5)
        b = r[5]
        self.assertEqual((b["items"], b["shops"]), ([{"item": "Rice", "unit": "kg", "pack": 1, "vendor": "Sharma Kirana"}, {"item": "Green chilli", "unit": "g", "pack": 250, "vendor": "Green Park Sabzi"}], ["Sharma Kirana", "Green Park Sabzi"]))
        self.assertEqual(sorted((c["item"], c["amount"], c["unit"]) for c in b["counts"]), [("Green chilli", 0.5, "kg"), ("Rice", 2, "kg")])
        self.assertEqual([(x["vendor"], x["item"], x["amount"], x["paidPaise"]) for x in b["buys"]], [("Sharma Kirana", "Rice", 6, 39000)])   # the same tap twice is one purchase
        self.assertEqual(list(b["orders"].values()), [1])

    def test_a_thing_changes_under_its_name_and_goes_and_a_shop_is_one_shop_however_it_is_written(self):
        r = run(self.THING(), self.THING("RICE", "kg", "5", "sharma  kirana"), self.BUY(), ask(COOK, f"kitchen_item_remove_v1('{K}', 'rice')"), self.BUY())["rs"]
        self.assertEqual((r[2]["items"], r[2]["shops"]), ([{"item": "Rice", "unit": "kg", "pack": 5, "vendor": "Sharma Kirana"}], ["Sharma Kirana"]))
        self.assertEqual((r[3], r[4]["items"], r[4]["shops"]), ({"ok": True}, [], ["Sharma Kirana"]))

    def test_a_count_in_kilos_says_nothing_about_pieces(self):
        r = run(self.THING("Lemon"), self.COUNT([{"item": "Lemon", "amount": 2, "unit": "kg"}]), self.BOUGHT("Lemon"), self.THING("Lemon", "pc", "12"), self.BUY())["rs"][-1]
        self.assertEqual((r["counts"], r["buys"]), ([], []))

    def test_what_makes_no_sense_is_refused_and_a_count_is_whole_or_nothing(self):
        r = run(self.THING(""), self.THING(pack="0"), self.THING(pack="'NaN'"), self.THING("Egg", "pc", "1.5"), self.THING("Egg", "dozen"), self.THING(shop=" "), self.BOUGHT())["rs"]
        self.assertEqual([x["error"] for x in r], ["name", "pack", "pack", "pack", "pack", "shop", "gone"])
        r = run(self.THING(), self.COUNT([{"item": "Rice", "amount": 1, "unit": "kg"}, {"item": "Rice", "amount": -1, "unit": "kg"}]), self.COUNT([{"item": "Rice", "amount": 1, "unit": "l"}]), self.COUNT([{"item": "Rice", "amount": "2", "unit": "kg"}]), self.COUNT([]), self.BOUGHT(amount="0"), self.BOUGHT(paid=0), self.BOUGHT(unit="pc"), self.BUY())["rs"]
        self.assertEqual([x["error"] for x in r[1:8]], ["count", "count", "count", "rows", "amount", "paid", "amount"])
        self.assertEqual((r[8]["counts"], r[8]["buys"]), ([], []))

    def test_nobody_else_sees_or_writes_it(self):
        for who in (CUST, RIDER):
            r = run(self.THING(who=who), self.COUNT([{"item": "Rice", "amount": 1, "unit": "kg"}], who), self.BOUGHT(who=who), ask(who, f"kitchen_item_remove_v1('{K}', 'Rice')"))["rs"]
            self.assertEqual([x["error"] for x in r], ["not_allowed"] * 4)
            with self.assertRaisesRegex(Exception, "not_staff"):
                run(self.THING(), self.BUY(who))
        with self.assertRaisesRegex(Exception, "permission denied"):
            run(ask(COOK, f"ai_shop('{K}', 'x')"))


if __name__ == "__main__":
    unittest.main()
