# CR-0175: one place decides who is told, when, how loud and with which words (20261225180000_notices.sql). Every check ends in ROLLBACK.
# Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_notices.py
import json, os, re, sys, time, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_schema import TOKEN, sql, migration_inside
from test_order_tracking import CUST, K, O, OTHER, RIDER, SETUP, who

MIG = [m for m in (migration_inside(["20261225180000_notices.sql"], "to_regclass('public.notices') is not null"),
                   migration_inside(["20270102100000_refund_short.sql"], "to_regproc('public.refund_short') is not null"),
                   migration_inside(["20270102130000_unpaid_is_not_placed.sql"], "exists (select 1 from pg_proc where proname = 'notices_for_order' and prosrc like '%#2077%')")) if m]
COOK, COOK2, ADM, R2 = [f"00000000-0000-0000-0000-0000000000{x}" for x in ("c5", "c8", "c6", "c7")]
O2, O3 = O.replace("f1", "f2"), O.replace("f1", "f3")
D1, D2 = [f"00000000-0000-0000-0000-0000000000{x}" for x in ("d1", "d2")]
BASE = [f"insert into auth.users (id) values ('{COOK}'), ('{COOK2}'), ('{ADM}'), ('{R2}')", f"insert into kitchen_staff (kitchen_id, user_id) values ('{K}', '{COOK}'), ('{K}', '{COOK2}')", f"insert into admins (user_id) values ('{ADM}')",
        f"update kitchens set name = 'Hauz Khas Kitchen', synthetic = false, open = true, active = true, opens_at = null, closes_at = null, prep_minutes = 12 where id = '{K}'", f"update riders set name = 'Rahul Sharma', phone = '9876500001' where user_id = '{RIDER}'",
        f"insert into riders (user_id, online, name) values ('{R2}', false, 'Imran')", f"insert into menu_items (id, kitchen_id, name, price_paise, image_url) values ('{D1}', '{K}', 'Veg thali', 14000, 'https://x.test/thali.jpg'), ('{D2}', '{K}', 'Rajma chawal', 12000, 'https://x.test/rajma.jpg')",
        "alter table orders disable trigger orders_dispatch", "update settings set value = 'false' where name in ('drop_code_on', 'pickup_code_on')", "delete from notice_devices"]
ITEMS = json.dumps([{"menu_item_id": D1, "name": "Veg thali", "qty": 2, "price_paise": 14000}, {"menu_item_id": D2, "name": "Rajma chawal", "qty": 1, "price_paise": 12000}])


def dev(person, app, kind="web", n="", version="'2.0'"):
    return f"insert into notice_devices (person, app, kind, address, version) values ('{person}', '{app}', '{kind}', '{app}-{kind}-{person[-2:]}{n}', {version})"


def order(o=O, method="cod", items=ITEMS, note="'Less spicy. No onion'"):
    return f"insert into orders (id, kitchen_id, session_id, client_order_key, items, total_paise, address, pin_code, customer_name, customer_phone, instructions, payment_method) values ('{o}', '{K}', '{CUST}', '{o[-2:]}', '{items}', 34500, 'Flat 4, Green Park', '119999', 'Asha', '9876500009', {note}, '{method}')"


def go(*states, o=O, rider=RIDER):
    out = []
    for s in states:
        if s == "ready+":   # Ready, and the rider is named
            out += [f"update orders set status = 'ready' where id = '{o}'", f"update orders set rider_id = '{rider}' where id = '{o}'"]
        else:
            out.append(f"update orders set status = '{s}' where id = '{o}'")
    return out


TICK = "select notices_tick_v1()"
AGAIN = ["update notices set next_at = now() where closed_at is null and round > 0 and next_at is not null", "update notice_sends set made_at = made_at - interval '61 seconds', heard_at = heard_at - interval '61 seconds'"]
AGE = lambda m, o=O: f"update orders set created_at = now() - interval '{m} minutes' where id = '{o}'"
TAKE = "insert into res (r) select notice_sends_take_v1(500)"
ALL = "(select jsonb_agg(r order by i) from res) as rs, (select coalesce(jsonb_agg(jsonb_build_object('app', app, 'kind', kind, 'step', step, 'level', level, 't', words ->> 'title', 'b', words ->> 'body', 'why', why, 'round', round, 'person', right(person, 2)) order by id), '[]') from notices) as n"


def raw(*steps, final):
    def flat(x):
        return [y for e in x for y in flat(e)] if isinstance(x, (list, tuple)) else [x]
    return sql("begin; " + "; ".join(MIG + SETUP + BASE + flat(steps) + ["reset role", f"select {final}"]) + "; rollback;")


def run(*steps, final=ALL):
    r = raw(*steps, final=final)
    assert isinstance(r, list), r
    return r[-1]


def ask(uid, call):
    return who(uid) + [f"insert into res (r) select to_jsonb({call})", "reset role"]


def lines(r, **by):   # (title, body, why) of the lines that fit
    return [(x["t"], x["b"], x["why"]) for x in r["n"] if all(x[k] == v for k, v in by.items())]


def act(kind, do, receipt=None):   # the tap on the alert, by a phone without a login
    get = lambda col: f"(select s.{col} from notice_sends s join notices n on n.id = s.notice_id where n.kind = '{kind}' and not s.stop order by s.id desc limit 1)"
    return [f"create temp table if not exists tap (s bigint, r uuid)", "delete from tap", "grant all on tap to public", f"insert into tap select {get('id')}, {'%s' % repr(receipt) if receipt else get('receipt')}", "set local role anon", "select set_config('request.jwt.claims', '{\"role\":\"anon\"}', true)",
            f"insert into res (r) select notice_act_v1(s, r, '{do}') from tap", "reset role"]


SECRETS = ("Asha", "98765", "Flat 4", "Green Park", "345")   # the customer of order(): name, phone, address, and the ₹345 of the bill


UUID4 = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")
RING_MS, DAY_MS = 40 * 60 * 1000, 24 * 60 * 60 * 1000


def nothing_about_the_customer(sends, now=None):
    """The kitchen's ring, as notice_sends_take_v1 hands it out, says nothing about the customer of order() (story 2052).
    Some parts are made by the database and not from the order, and their digits can hold "345" by chance (CI run 53025665977: a receipt that ended in 109345):
      send              notice_sends.id, an identity number; the same beside the message and in it
      receipt           notice_sends.receipt, gen_random_uuid(): a version 4 uuid
      at, version       ms(now()), ms(updated_at): a time in ms
      since, ends       notices_kitchen: since when the first order waits, and 40 minutes after that
      orders[].since    since when that order waits
      step              "<the id of an order of the ring>:<the time in ms it began>"
    Each is first held to exactly that, and only then left out (of the step only its time). A price in the place of a time is no time of today.
    Everything else is searched, also a part nobody expected."""
    now = time.time() * 1000 if now is None else now
    rest = json.loads(json.dumps(sends))

    def need(ok, what, v):
        assert ok, f"{what} is not as the database makes it: {v!r}"

    def a_time(v):
        return type(v) is int and abs(v - now) < DAY_MS

    for x in rest:
        m = x["message"]
        send, inside = x.pop("send", None), m.pop("send", None)
        need(type(send) is int and send > 0, "send (a row number)", send)
        need(type(inside) is int and inside == send, "message.send (the same row number)", inside)
        receipt = m.pop("receipt", None)
        need(isinstance(receipt, str) and UUID4.fullmatch(receipt), "receipt (a random uuid, version 4)", receipt)
        since, ends = m.pop("since", None), m.pop("ends", None)
        need(a_time(since), "since (a time of today in ms)", since)
        need(type(ends) is int and ends == since + RING_MS, "ends (40 minutes after since)", ends)
        for k in ("at", "version"):
            v = m.pop(k, None)
            need(a_time(v), f"{k} (a time of today in ms)", v)
        for o in m["orders"]:
            v = o.pop("since", None)
            need(a_time(v) and v >= since, "orders[].since (a time of today in ms, not before since)", v)
        order, _, began = str(m.get("step")).rpartition(":")
        need(order in [o.get("id") for o in m["orders"]] and began.isascii() and began.isdigit() and a_time(int(began)), "step (an order of the ring, then the time it began)", m.get("step"))
        m["step"] = order
    left = json.dumps(rest)
    for secret in SECRETS:
        assert secret not in left, secret


cook, cook2, adm, rid, cus = dev(COOK, "kitchen", "android"), dev(COOK2, "kitchen"), dev(ADM, "admin", "android"), dev(RIDER, "rider", "android"), dev(CUST, "customer")
ST = f"(select status from orders where id = '{O}') as st"


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Kitchen(unittest.TestCase):
    def test_a_new_order_rings_on_every_phone_of_the_kitchen_with_the_dishes_and_nothing_about_the_customer(self):
        r = run(cook, cook2, dev(COOK, "kitchen", "web"), order(), TAKE)
        self.assertEqual(lines(r, kind="kitchen_ring"), [("New order", "2 Veg thali, 1 Rajma chawal.\nNote: Less spicy. No onion", None)] * 2, r)
        m = r["rs"][0]
        self.assertEqual(sorted(x["address"] for x in m), sorted(["kitchen-android-c5", "kitchen-web-c5", "kitchen-web-c8"]), r)
        self.assertEqual({(x["message"]["level"], x["message"]["round"], x["message"]["orders"][0]["dishes"], x["ttl"]) for x in m}, {("ring", 1, "2 Veg thali, 1 Rajma chawal", 60)})
        nothing_about_the_customer(m)

    def test_an_online_order_rings_only_when_its_money_is_there(self):
        pay = f"update orders set paid_at = now() where id = '{O}'"
        self.assertEqual(run(cook, order(method="online"), TICK)["n"], [])
        self.assertEqual(len(lines(run(cook, order(method="online"), pay), kind="kitchen_ring")), 1)

    def test_the_customer_is_told_placed_only_when_the_money_is_there_and_only_once(self):   # #2077
        pay = f"update orders set paid_at = now() where id = '{O}'"
        self.assertEqual(lines(run(cus, order(method="online"), TICK), app="customer"), [])
        self.assertEqual(lines(run(cus, order(method="online"), pay, TICK), app="customer"), [("Order placed", "Working out the time.", None)])

    def test_an_online_order_that_ends_unpaid_tells_the_customer_nothing(self):   # #2077
        end = f"update orders set status = 'cancelled', cancel_reason = 'The payment was not finished in 15 minutes.' where id = '{O}'"
        self.assertEqual(lines(run(cus, order(method="online"), end), app="customer"), [])

    def test_a_phone_that_comes_late_rings_at_the_next_look(self):
        r = run(order(), TICK, cook, TICK, TAKE)
        self.assertEqual([x["address"] for x in r["rs"][0]], ["kitchen-android-c5"], r)
        r = run(cook, order(), "update notices set created_at = now() - interval '1 minute'", dev(COOK, "kitchen"), TICK, TAKE)   # the same cook opens the page on a second phone
        self.assertEqual(sorted(x["address"] for x in r["rs"][0]), ["kitchen-android-c5", "kitchen-web-c5"], r)

    def test_it_rings_again_every_15_seconds_and_a_phone_that_heard_is_only_reminded(self):
        heard = "select notice_heard_v1(s.id, s.receipt) from notice_sends s join notice_devices d on d.id = s.device_id where d.kind = 'android'"
        r = run(cook, dev(COOK, "kitchen", "web"), order(), TAKE, heard, "update notices set next_at = now() where next_at is not null", TICK, TAKE, final="(select jsonb_agg(r order by i) from res) as rs, (select extract(epoch from next_at - now())::int from notices where kind = 'kitchen_ring') as next")
        self.assertEqual([sorted(x["kind"] for x in m) for m in r["rs"]], [["android", "web"], ["web"]], r)
        self.assertEqual(r["next"], 15)
        r = run(cook, order(), TAKE, heard, AGAIN, TICK, TAKE)
        self.assertEqual([len(m) for m in r["rs"]], [1, 1], r)

    def test_the_answer_stops_it_everywhere_and_the_next_order_rings_on(self):
        r = run(cook, cook2, order(), TAKE, go("accepted"), TAKE)
        self.assertEqual(lines(r, kind="kitchen_ring"), [("New order", "2 Veg thali, 1 Rajma chawal.\nNote: Less spicy. No onion", "answered")] * 2, r)
        self.assertEqual([(x["kind"], x["message"].get("stop")) for x in r["rs"][1]], [("android", True), ("web", True)], r)
        one = json.dumps([{"menu_item_id": D2, "name": "Khichdi", "qty": 1}])
        r = run(cook, order(), order(O2, items=one, note="null"), "update orders set created_at = now() - interval '1 minute' where id = '%s'" % O, go("accepted"), TICK)
        self.assertEqual(lines(r, kind="kitchen_ring"), [("New order", "1 Khichdi.", None)], r)   # one line rang through; it speaks of the one that is left

    def test_three_orders_are_one_line_with_three_rows(self):
        r = run(cook, [order(o) for o in (O, O2, O3)], TICK)
        self.assertEqual(lines(r, kind="kitchen_ring")[0][0], "3 new orders", r)
        self.assertEqual(lines(r, kind="kitchen_ring")[0][1].count("\n"), 2)

    def test_your_phone_rings_after_4_minutes_or_after_1_when_no_phone_of_the_kitchen_heard(self):
        heard = "select notice_heard_v1(id, receipt) from notice_sends"
        self.assertEqual(lines(run(cook, adm, order(), TAKE, heard, AGE(3), TICK), app="admin"), [])
        self.assertEqual(lines(run(cook, adm, order(), TAKE, AGE(2), TICK), app="admin")[0][0], "Hauz Khas Kitchen: no answer")
        r = run(cook, adm, order(), TAKE, heard, AGE(5), TICK, go("accepted"), TICK)
        got = [x for x in r["n"] if x["app"] == "admin"]
        self.assertEqual([(x["t"], x["level"], x["why"]) for x in got], [("Hauz Khas Kitchen: no answer", "ring", "replaced"), ("Hauz Khas Kitchen has answered", "silent", None)], r)
        self.assertRegex(got[0]["b"], r"^1 order, waiting since \d{1,2}:\d\d (am|pm)\.$"); self.assertEqual(got[1]["b"], "After 5 min. Nothing to do.")

    def test_i_am_on_it_stops_your_ring_and_gives_the_order_15_minutes(self):
        many = f"insert into notice_sends (notice_id, device_id, round, sent_at) select n.id, d.id, g, now() from notices n, notice_devices d, generate_series(20, 40) g where n.kind = 'kitchen_ring' and d.app = 'kitchen'"
        W = "select order_watch_v2()"
        r = run(cook, adm, order(), many, AGE(11), W, final=ST); self.assertEqual(r["st"], "cancelled", r)      # asked more than 12 times: 10 minutes are enough
        r = run(cook, adm, order(), AGE(11), W, final=ST); self.assertEqual(r["st"], "placed", r)                  # nobody was really asked: it waits
        r = run(cook, adm, order(), many, AGE(11), TICK, act("no_answer", "on_it"), W, TICK, final=ST + ", " + ALL)
        self.assertEqual((r["st"], r["rs"][0]["ok"], [x["why"] for x in r["n"] if x["app"] == "admin"]), ("placed", True, ["on_it"]), r)
        r = run(cook, adm, order(), many, AGE(16), TICK, act("no_answer", "on_it"), W, final=ST); self.assertEqual(r["st"], "cancelled", r)

    def test_is_it_ready_comes_once_after_3_minutes_and_one_tap_makes_it_ready(self):
        late = f"update orders set ready_by = now() - interval '4 minutes' where id = '{O}'"
        r = run(cook, order(), go("accepted"), late, TICK, TICK)
        self.assertEqual(lines(r, kind="not_ready"), [("No. 0000 is 4 min late", "Veg thali, Rajma chawal. Packed? Tap Ready.", None)], r)
        r = run(cook, order(), go("accepted"), late, TICK, act("not_ready", "ready"), act("not_ready", "ready"), final=ST + ", " + ALL + f", (select by_user from order_events where order_id = '{O}' and event = 'order.ready') as who")
        self.assertEqual((r["st"], [x["ok"] for x in r["rs"]], r["who"], lines(r, kind="not_ready")[0][2]), ("ready", [True, True], COOK, "answered"), r)

    def test_a_tap_works_only_with_its_own_receipt_for_its_own_line_and_while_he_belongs_to_the_team(self):
        late = [cook, order(), go("accepted"), f"update orders set ready_by = now() - interval '4 minutes' where id = '{O}'", TICK]
        for steps, err in ((act("not_ready", "ready", "00000000-0000-0000-0000-000000000000"), "unknown"), ([f"delete from kitchen_staff where user_id = '{COOK}'"] + act("not_ready", "ready"), "not_allowed"), (act("not_ready", "on_it"), "not_here")):
            r = run(late, steps, final=ST + ", " + ALL)
            self.assertEqual((r["rs"][0]["error"], r["st"]), (err, "accepted"), r)

    def test_somebody_who_left_the_team_is_not_rung_any_more(self):
        r = run(cook, cook2, order(), f"delete from kitchen_staff where user_id = '{COOK}'", TICK)
        self.assertEqual({x["person"]: x["why"] for x in r["n"]}, {"c5": "left_the_team", "c8": None}, r)

    def test_stop_cooking_only_after_the_kitchens_yes_and_never_for_its_own_no(self):
        by = lambda w: f"select cancel_order_core('{O}', '{w}', 'x')"
        r = run(cook, order(), go("accepted"), by("customer"))
        self.assertEqual(lines(r, kind="stop_cooking"), [("Cancelled. Stop cooking", "No. 0000: 2 Veg thali, 1 Rajma chawal.", None)], r)
        self.assertEqual(lines(run(cook, order(), go("accepted"), by("kitchen")), kind="stop_cooking"), [])
        self.assertEqual(lines(run(cook, order(), by("customer")), kind="stop_cooking"), [])


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Rider(unittest.TestCase):
    ready = [rid, order(), go("accepted", "preparing", "ready+")]

    def test_a_new_delivery_sounds_three_times_until_there_is_a_sign(self):
        r = run(self.ready, [AGAIN + [TICK] for _ in range(5)], TAKE)
        self.assertEqual([(x["t"], x["b"], x["round"]) for x in r["n"] if x["app"] == "rider"], [("New delivery · No. 0000", "1 packet is ready at the kitchen.", 3)], r)
        self.assertNotIn("Green Park", json.dumps(r["rs"])); self.assertNotIn("98765", json.dumps(r["rs"]))
        for sign in (act("delivery", "ok"), who(RIDER) + ["select rider_ping(28.6, 77.2)", "reset role", TICK]):
            self.assertEqual(lines(run(self.ready, sign, TICK), app="rider")[0][2] in ("answered", "seen"), True)

    def test_when_it_is_taken_away_he_hears_what_to_do_with_the_food(self):
        cancel = f"select cancel_order_core('{O}', 'admin', 'x')"
        self.assertEqual(lines(run(self.ready, cancel), app="rider")[-1][:2], ("Cancelled · No. 0000", "Do not pick it up."))
        r = run(self.ready, go("out_for_delivery"), f"insert into order_events (order_id, kitchen_id, session_id, event) values ('{O}', '{K}', '{CUST}', 'order.picked_up')", cancel)
        self.assertEqual(lines(r, app="rider")[-1][:2], ("Cancelled · No. 0000", "Take the food back to the kitchen."), r)
        r = run(self.ready, dev(R2, "rider", "android"), f"update riders set online = true where user_id = '{R2}'", f"select rider_swap('{O}', '{R2}', 'admin', 'changed')")
        self.assertEqual([(x["person"], x["t"][:9], x["why"]) for x in r["n"] if x["app"] == "rider"], [("a2", "New deliv", "replaced"), ("a2", "Cancelled", None), ("c7", "New deliv", None)], r)

    def test_location_band_hai_only_on_an_installed_app_and_it_goes_when_the_place_is_back(self):
        quiet = f"update riders set located_at = now() - interval '2 minutes' where user_id = '{RIDER}'"
        away = [order(), go("accepted", "preparing", "ready+", "out_for_delivery"), quiet, TICK]
        self.assertEqual(lines(run(rid, away), kind="place_off"), [("Location band hai", "Location allow karein, tabhi customer ko aap dikhenge.", None)])
        self.assertEqual(lines(run(rid, away, f"update riders set located_at = now() where user_id = '{RIDER}'", TICK), kind="place_off")[0][2], "over")
        self.assertEqual(lines(run(rid.replace("'android'", "'web'"), away), kind="place_off"), [])


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Customer(unittest.TestCase):
    def steps(self, *more):
        return run(cus, order(), more)

    def test_each_new_step_is_one_line_and_cooking_makes_no_second_sound(self):
        r = run(cus, order(), TAKE, go("accepted"), TAKE, go("preparing"), TAKE, go("ready+"), TAKE, go("out_for_delivery"), TAKE, go("delivered"), TAKE)
        got = [[(x["message"]["title"], x["message"]["body"], x["message"]["level"]) for x in m] for m in r["rs"]]
        eta = lambda t: t.split(" • ")[-1]
        self.assertEqual([[(eta(t), b, l) for t, b, l in m] for m in got], [
            [("Order placed", "Working out the time.", "sound")], [("Accepted", "The kitchen accepted your order.", "sound")], [("Cooking now", "Your order is being cooked.", "silent")], [("Food is ready", "Your order is ready.", "sound")],
            [("On the way", "Rahul is bringing your order.", "sound")], [("Delivered", "Enjoy your meal.", "silent")]], r)
        self.assertNotIn("min", got[0][0][0]); self.assertRegex(got[1][0][0], r"^\d+ min • ")   # no minutes before the kitchen's yes
        self.assertEqual({x["tag"] if "tag" in x else None for x in r["n"]}, {None}); self.assertEqual(len({m[0]["message"]["tag"] for m in r["rs"]}), 1)   # one order, one place on the phone
        v = [m[0]["message"]["version"] for m in r["rs"]]; self.assertEqual(v, sorted(v))

    def test_at_the_door_i_am_coming_and_once_more_after_5_minutes(self):
        way = [order(), go("accepted", "preparing", "ready+", "out_for_delivery")]
        there = lambda m=0: f"insert into order_events (order_id, kitchen_id, session_id, event, created_at) values ('{O}', '{K}', '{CUST}', 'order.arriving', now() - interval '{m} minutes')"
        self.assertEqual(lines(run(cus, way, there()), kind="door"), [("Rahul is at your door", "Keep ₹345 ready.", None)])
        code = "update settings set value = 'true' where name = 'drop_code_on'"
        self.assertEqual(lines(run(cus, way, code, there()), kind="door")[0][1], "Keep ₹345 ready. Tap for delivery code.")
        self.assertEqual(lines(run(cus, way, code, f"update orders set payment_method = 'online', paid_at = now() where id = '{O}'", there()), kind="door")[0][1], "Tap for delivery code.")
        r = run(cus, way, there(), act("door", "coming"), act("door", "coming"), final=ALL + f", (select count(*) from order_events where event = 'order.coming') as c")
        self.assertEqual(([x["ok"] for x in r["rs"]], r["c"], lines(r, kind="door")[0][1]), ([True, True], 1, "Rahul knows you are coming."), r)
        self.assertEqual(lines(run(cus, way, there(6), TICK), kind="door_wait"), [("Rahul is still waiting", "Please come to the door, or call.", None)])

    def test_a_little_late_is_said_once_with_no_minutes(self):
        late = f"update orders set arrive_by = now() - interval '11 minutes' where id = '{O}'"
        r = run(cus, order(), go("accepted"), late, TICK, go("preparing", "ready+"), TICK, go("out_for_delivery"), TICK)
        self.assertEqual(lines(r, kind="late"), [("A little late", "On the way. Waiting on the rider.", None)], r)

    def test_we_could_not_take_it_and_what_happens_to_the_money(self):
        cancel = lambda who_, why: f"select cancel_order_core('{O}', '{who_}', '{why}')"
        no = lambda *s: lines(run(cus, order(), *s), kind="no")
        self.assertEqual(no(cancel("kitchen", "Rajma chawal is sold out today.")), [("We could not take your order", "Rajma chawal is sold out today. Nothing to pay.", None)])
        self.assertEqual(no(cancel("admin", "The kitchen did not answer in 10 minutes.")), [("We cancelled your order", "The kitchen did not answer. Nothing to pay.", None)])
        pay = [f"insert into payments (order_id, provider, provider_order_id, amount_paise) values ('{O}', 'fake', 'g1', 34500)", f"update orders set payment_method = 'online' where id = '{O}'", "select payment_paid_v2('fake', 'g1', 'p1')"]
        self.assertEqual(no(pay, cancel("kitchen", "Rajma chawal is sold out today"), TICK)[-1][:2], ("We could not take your order", "Your ₹345 comes back in 5 to 7 days. Rajma chawal is sold out today."))
        r = run(cus.replace("'web'", "'android'"), order(), TAKE, cancel("customer", "x"), TAKE)   # his own cancel: no alert, the card goes
        self.assertEqual((lines(r, kind="no"), [x["message"].get("stop") for x in r["rs"][1]]), ([], [True]), r)

    def test_who_has_the_app_gets_nothing_from_the_browser(self):
        r = run(cus, dev(CUST, "customer", "android"), order(), TAKE)
        self.assertEqual([x["kind"] for x in r["rs"][0]], ["android"], r)

    def test_the_old_app_still_gets_a_number_and_the_new_ones_get_none(self):
        support = "update settings set value = '\"9876511111\"' where name = 'support_phone'"
        old = run(support, dev(CUST, "customer", "android", version="null"), order(), TAKE)["rs"][0][0]["message"]
        new = run(support, dev(CUST, "customer", "android"), order(), TAKE)["rs"][0][0]["message"]
        self.assertEqual((old["kitchen_phone"], old["call"], old["status"], "98765" in json.dumps(new)), ("9876511111", "support", "placed", False), (old, new))

    def test_old_news_never_covers_new(self):
        r = run(cus, order(), go("accepted", "preparing", "ready+"), f"select notice_put('{CUST}', 'customer', 'step', 'order:{O}', 'accepted-again', '{O}', '{K}', '{{\"title\": \"old\", \"body\": \"old\"}}', 1)")
        self.assertEqual([x["t"].split(" • ")[-1] for x in r["n"] if x["why"] is None], ["Food is ready"], r)


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Questions(unittest.TestCase):
    done = [cus, order(items=json.dumps([{"menu_item_id": D2, "name": "Rajma chawal", "qty": 1}])), go("accepted", "preparing", "ready+", "out_for_delivery", "delivered"), "alter table orders disable trigger user", f"update orders set delivered_at = now() - interval '45 minutes', created_at = now() - interval '80 minutes', arrive_by = now() - interval '40 minutes' where id = '{O}'", "alter table orders enable trigger user", "alter table orders disable trigger orders_dispatch"]
    NOON = "select notices_wishes((current_date + time '12:00') at time zone 'Asia/Kolkata')"

    def test_how_was_it_comes_once_and_good_is_saved_with_the_app_closed(self):
        night = "select notices_wishes((current_date + time '23:00') at time zone 'Asia/Kolkata')"
        self.assertEqual(lines(run(self.done, night), kind="how"), [])
        r = run(self.done, self.NOON, self.NOON, "select notice_rounds()", act("how", "good"), final=ALL + f", (select food_score from order_ratings where order_id = '{O}') as s")
        self.assertEqual((lines(r, kind="how"), r["s"], r["rs"][0]["ok"]), ([("How was the rajma chawal?", "Your answer goes to the cook.", "answered")], 5, True), r)
        off = who(CUST) + ["select notice_choice_v1('how', false)", "reset role"]
        late = ["alter table orders disable trigger user", f"update orders set arrive_by = delivered_at - interval '11 minutes' where id = '{O}'", "alter table orders enable trigger user"]
        rated = f"insert into order_ratings (order_id, food_score, kitchen_id) values ('{O}', 4, '{K}')"
        for stop in (off, late, rated):
            self.assertEqual(lines(run(self.done, stop, self.NOON), kind="how"), [], stop)

    def test_a_dish_that_was_asked_for_is_back_once(self):
        wish = who(CUST) + [f"insert into res (r) select dish_wish_v1('{D2}', true)", "insert into res (r) select notice_choices_v1()", "reset role", "update notice_wishes set created_at = now() - interval '1 day'"]
        off, on = (f"update menu_items set available = {x} where id = '{D2}'" for x in ("false", "true"))
        r = run(cus, off, wish, self.NOON, on, self.NOON, self.NOON)
        self.assertEqual((r["rs"][0]["ok"], r["rs"][1]["dishes"], lines(r, kind="dish")), (True, [D2], [("Rajma chawal is back", "You asked us to tell you.", None)]), r)
        gone = who(CUST) + [f"select dish_wish_v1('{D2}', false)", "reset role"]
        self.assertEqual(lines(run(cus, off, wish, gone, on, self.NOON), kind="dish"), [])

    def test_yesterday_in_one_line_and_on_monday_the_week(self):
        at = lambda d, t: f"select notices_admin(timestamptz '{d} {t}+05:30')"
        day = lambda i, d, st, extra="": [order(O.replace("f1", f"{i:02x}")), "alter table orders disable trigger user", f"update orders set status = '{st}', created_at = timestamptz '{d} 13:00+05:30', delivered_at = case when '{st}' = 'delivered' then timestamptz '{d} 13:20+05:30' end, arrive_by = timestamptz '{d} 13:25+05:30'{extra} where id = '{O.replace('f1', f'{i:02x}')}'", "alter table orders enable trigger user", "alter table orders disable trigger orders_dispatch"]
        good = [day(i, "2026-12-22", "delivered") for i in range(1, 4)]
        lost = day(9, "2026-12-22", "cancelled", ", cancelled_by = 'admin', cancel_reason = 'The kitchen did not answer in 10 minutes.'")
        y = lambda *s: lines(run(adm, *s), kind="yesterday")
        self.assertEqual(y(good, at("2026-12-23", "08:05"), at("2026-12-23", "09:05")), [("3 orders, 3 on time", "Yesterday. Nothing needs you.", None)])
        self.assertEqual(y(good, lost, at("2026-12-23", "08:05")), [("1 order lost yesterday", "Nobody answered in time. 3 delivered.", None)])
        self.assertEqual(y(good, at("2026-12-23", "07:55")), []); self.assertEqual(y(at("2026-12-23", "08:05")), [])
        ask_ = f"insert into area_requests (user_id, pin, created_at) values ('{CUST}', '110017', '2026-12-22 12:00+05:30')"
        self.assertEqual(y(good, lost, ask_, at("2026-12-28", "08:05")), [("4 orders last week", "3 on time, 1 lost. 1 person asked for 110017.", None)])

    def test_money_back_that_did_not_go_reaches_you(self):
        owed = f"insert into refunds (source, order_id, route, amount_paise, why, state) values ('payment:x', '{O}', 'gateway', 100, 'x', 'stuck')"
        self.assertEqual(lines(run(adm, order(), owed, TICK), kind="money_stuck"), [("Money back did not go", "No. 0000. Tap to see why.", None)])

    def test_a_refund_the_balance_cannot_pay_reaches_you_at_the_first_no(self):
        owed = f"insert into refunds (source, order_id, route, amount_paise, why, state, tries) values ('payment:x', '{O}', 'gateway', 100, 'x', 'sending', 1)"
        for said in ("the gateway said 400 BAD_REQUEST_ERROR: invalid request sent", "Your account does not have enough balance to carry out the refund operation."):
            r = run(adm, order(), owed, f"select refund_failed_v1(id, '{said}') from refunds")
            self.assertEqual(lines(r, kind="money_stuck"), [("Money back did not go", "No. 0000. Tap to see why.", None)], said)
        quiet = run(adm, order(), owed, "select refund_failed_v1(id, 'the gateway did not answer') from refunds")
        self.assertEqual(lines(quiet, kind="money_stuck"), [])

    def test_a_short_refund_tells_you_once_and_again_when_it_ends_stuck(self):
        owed = f"insert into refunds (source, order_id, route, amount_paise, why, state, tries) values ('payment:x', '{O}', 'gateway', 100, 'x', 'sending', 1)"
        no = "select refund_failed_v1(id, 'invalid request sent') from refunds"
        again = "update refunds set state = 'sending', tries = tries + 1"
        steps = lambda r: [x["step"] for x in r["n"] if x["kind"] == "money_stuck"]
        self.assertEqual(steps(run(adm, order(), owed, no, TICK, again, no, TICK)), ["short"])
        self.assertEqual(sorted(steps(run(adm, order(), owed, no, TICK, again, "update refunds set tries = 8", no, TICK, TICK))), ["short", "stuck"])

    def test_we_are_open_goes_once_to_who_asked_and_only_while_it_is_true(self):
        wish = who(CUST) + [f"insert into res (r) select open_alert_add_v2('{K}')", "reset role"]
        shut, open_ = (f"update kitchens set open = {x} where id = '{K}'" for x in ("false", "true"))
        r = run(cus, shut, wish, TICK, open_, TICK, TICK)
        self.assertEqual((r["rs"][0], lines(r, kind="open")), ({"ok": True}, [("We are open", "You asked us to tell you.", None)]), r)
        self.assertEqual(lines(run(cus, shut, wish, TICK), kind="open"), [])
        self.assertEqual(run(shut, wish)["rs"][0]["error"], "no_push")

    def test_two_stars_reach_you_silently_and_a_disputed_payment_with_a_sound(self):
        r = run(adm, order(), go("accepted", "preparing", "ready+", "out_for_delivery", "delivered"), f"insert into order_ratings (order_id, food_score, kitchen_id) values ('{O}', 2, '{K}')", f"update orders set money_due_reason = 'says_already_paid' where id = '{O}'")
        self.assertEqual([(x["t"], x["b"], x["level"]) for x in r["n"] if x["kind"] in ("bad_rating", "paid_or_not")], [("2 stars for the food", "Veg thali, Rajma chawal, Hauz Khas Kitchen.", "silent"), ("₹345: paid or not?", "The customer says yes. We see no payment.", "sound")], r)

    def test_a_rider_without_a_sign_for_2_minutes_reaches_you(self):
        named = f"update order_riders set named_at = now() - interval '3 minutes' where order_id = '{O}'"
        r = run(adm, order(), go("accepted", "preparing", "ready+"), named, TICK, act("no_rider", "ok"), who(RIDER) + ["select rider_ping(28.6, 77.2)", "reset role"], TICK)
        self.assertEqual(lines(r, kind="no_rider"), [("No rider for No. 0000", "Rahul has not answered. The food is ready.", "over")], r)


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Phones(unittest.TestCase):
    save = lambda self, u, **p: ask(u, "device_save_v1('%s')" % json.dumps({"app": "kitchen", "kind": "android", "address": "tok", "version": "2.0", **p}))

    def test_a_phone_is_saved_for_an_app_only_by_somebody_of_that_app(self):
        r = run(self.save(COOK), self.save(CUST), self.save(CUST, app="customer"), self.save(CUST, app="admin"), self.save(COOK, kind="web"), self.save(COOK, kind="toaster"), final=ALL + ", (select jsonb_agg(app || ' ' || right(person, 2) order by id) from notice_devices) as d")
        self.assertEqual(([x.get("error") for x in r["rs"]], r["d"]), ([None, "not_allowed", None, "not_allowed", "invalid_request", "invalid_request"], ["kitchen c5", "customer a1"]), r)
        self.assertEqual(len(r["rs"][0]["key"]), 48)

    def beat(self, *between, order_=True):
        return run(self.save(COOK), order() if order_ else "select 1", *between, "create temp table k (i bigint, k text)", "grant all on k to public", "insert into k select (r ->> 'id')::bigint, r ->> 'key' from res", "delete from res", "set local role anon",
                   "insert into res (r) select device_beat_v1(i, k) from k", "insert into res (r) select device_beat_v1(i, 'wrong') from k", "reset role")["rs"]

    def test_the_beat_says_what_rings_so_an_order_is_heard_without_googles_messages(self):
        r = self.beat()
        self.assertEqual((r[0]["ok"], r[0]["ring"]["title"], r[1]["error"]), (True, "New order", "unknown_phone"), r)
        self.assertEqual(self.beat(order_=False)[0], {"ok": True, "ring": None})
        self.assertEqual(self.beat(f"delete from kitchen_staff where user_id = '{COOK}'")[0]["error"], "unknown_phone")   # no longer of the team: the key is dead

    def test_a_kitchen_phone_without_a_beat_for_3_minutes_reaches_you_while_the_kitchen_is_open(self):
        quiet = "update notice_devices set beats = true, seen_at = now() - interval '4 minutes' where app = 'kitchen'"
        shut = f"update kitchens set open = false where id = '{K}'"
        self.assertEqual(lines(run(cook, adm, quiet, TICK), kind="kitchen_silent")[0][0], "Hauz Khas Kitchen: no ring")
        self.assertEqual(lines(run(cook, adm, quiet, shut, TICK), kind="kitchen_silent"), [])
        self.assertEqual(lines(run(cook, adm, quiet, TICK, "update notice_devices set seen_at = now()", TICK), kind="kitchen_silent")[0][2], "over")
        self.assertEqual(lines(run(cook, adm, "update notice_devices set seen_at = now() - interval '4 minutes'", TICK), kind="kitchen_silent"), [])   # a browser page gives no beats and is not watched

    def test_phones_saved_the_old_way_are_told_too_in_the_app_of_their_work(self):
        old = lambda u, n: f"insert into push_subscriptions (session_id, endpoint, p256dh, auth) values ('{u}', 'https://push.test/{n}', 'k', 'a')"
        token = f"insert into push_devices (session_id, platform, token) values ('{COOK}', 'android', 'tok-c')"
        r = run(old(COOK, 1), old(CUST, 2), old(RIDER, 3), old(ADM, 4), token, f"delete from push_subscriptions where session_id = '{RIDER}'", final="(select jsonb_agg(right(person, 2) || ' ' || app || ' ' || kind order by person, app, kind) from notice_devices) as d")
        self.assertEqual(r["d"], ["a1 customer web", "c5 customer android", "c5 customer web", "c5 kitchen android", "c5 kitchen web", "c6 admin web", "c6 customer web"], r)

    def test_a_dead_address_is_told_nothing_more_and_a_failed_one_is_tried_three_times(self):
        done = lambda o: f"select notice_sends_done_v1((select jsonb_agg(jsonb_build_object('send', id) || '{json.dumps(o)}') from notice_sends where taken_at is not null and sent_at is null and error is null))"
        late = "update notice_sends set taken_at = taken_at - interval '40 seconds'"
        r = run(cook, order(), TAKE, done({"gone": True}), AGAIN, TICK, TAKE)
        self.assertEqual([len(x) for x in r["rs"]], [1, 0], r)
        no = done({"ok": False, "error": "down"})
        r = run(cus, order(), [[TAKE, no, late] for _ in range(4)], final=ALL + ", (select jsonb_agg(jsonb_build_array(tries, error)) from notice_sends) as s")
        self.assertEqual(([len(x) for x in r["rs"]], r["s"]), ([1, 1, 1, 0], [[3, "down"]]), r)

    def test_a_browser_that_gives_its_address_back_hears_whether_another_app_still_needs_it(self):
        sub = f"insert into push_subscriptions (session_id, endpoint, p256dh, auth) values ('{COOK}', 'https://p.test/a', 'k', 'a')"
        r = run(sub, ask(COOK, "device_forget_v1('https://p.test/a', 'kitchen')"), ask(COOK, "device_forget_v1('https://p.test/a', 'customer')"),
                final="(select jsonb_agg(r order by i) from res) as rs, (select count(*) from push_subscriptions) as old, (select count(*) from notice_devices) as n")
        self.assertEqual(([x["left"] for x in r["rs"]], r["old"], r["n"]), ([1, 0], 0, 0), r)

    def test_a_browser_changes_its_address_by_itself_and_stays_known(self):
        r = run(dev(COOK, "kitchen"), "update notice_devices set address = 'https://p.test/old', dead_at = now()", "set local role anon", "insert into res (r) select to_jsonb(device_renew_v1('https://p.test/old', 'https://p.test/new', 'k2', 'a2'))", "insert into res (r) select to_jsonb(device_renew_v1('https://p.test/nobody', 'https://p.test/x', 'k', 'a'))",
                "insert into res (r) select to_jsonb(device_renew_v1('https://p.test/new', 'http://plain', 'k', 'a'))", "reset role", final="(select jsonb_agg(r order by i) from res) as rs, (select jsonb_agg(jsonb_build_array(address, p256dh, person, dead_at is null)) from notice_devices) as d")
        self.assertEqual((r["rs"], r["d"]), ([True, False, False], [["https://p.test/new", "k2", COOK, True]]), r)

    def test_a_browser_that_rang_hears_that_it_is_over_and_a_customers_browser_does_not(self):
        r = run(dev(COOK, "kitchen"), dev(CUST, "customer"), order(), TICK, "update notice_sends set taken_at = now(), sent_at = now()", go("accepted"), TICK, final="(select coalesce(jsonb_agg(jsonb_build_array(n.app, n.kind)), '[]') from notice_sends s join notices n on n.id = s.notice_id where s.stop) as stops")
        self.assertEqual(r["stops"], [["kitchen", "kitchen_ring"]], r)

    def test_nobody_reads_the_tables_or_runs_the_inside_from_an_app_and_n8ns_door_is_shut(self):
        r = run(final="(select coalesce(jsonb_agg(t), '[]') from unnest(array['notices','notice_sends','notice_devices','notice_kinds','notice_wishes','notice_choices','order_claims']) t where has_table_privilege('authenticated', t, 'select') or has_table_privilege('anon', t, 'select')) as t, "
                "(select coalesce(jsonb_agg(p.proname), '[]') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('notice_put','notice_close','notices_for_order','notices_kitchen','notices_tick_v1','notice_rounds','notice_sends_take_v1','notice_sends_done_v1','notice_ready','notice_admins') and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))) as f, "
                "has_function_privilege('service_role', 'push_outbox_take(integer)', 'execute') as n8n")
        self.assertEqual((r["t"], r["f"], r["n8n"]), ([], [], False), r)

    def test_a_message_that_breaks_never_stops_an_order(self):
        r = run(cook, cus, "create or replace function notices_customer(o orders) returns void language plpgsql as $$ begin raise exception 'boom'; end $$", order(), go("accepted"), final=ST)
        self.assertEqual(r["st"], "accepted")

    def test_the_simulators_city_tells_nobody(self):
        self.assertEqual(run(f"update kitchens set synthetic = true where id = '{K}'", cook, cus, adm, order(), TICK, go("accepted"))["n"], [])


class Privacy(unittest.TestCase):
    """Story 2052. No database: the check of the kitchen's ring itself, on a message as notice_sends_take_v1 makes it."""
    NOW = 1798745522026

    def ring(self, receipt="d3518db0-08a0-4f17-af9e-ca2520429dea", send=86, at=NOW, since=NOW, **message):
        return [{"old": False, "ttl": 60, "auth": None, "kind": "android", "send": send, "p256dh": None, "address": "kitchen-android-c5", "message": {
            "v": 2, "at": at, "app": "kitchen", "tag": f"ring:{K}", "url": "/kitchen/", "body": "2 Veg thali, 1 Rajma chawal.\nNote: Less spicy. No onion", "ends": since + 2_400_000, "kind": "kitchen_ring", "send": send,
            "step": f"{O}:{since}", "level": "ring", "round": 1, "since": since, "title": "New order", "orders": [{"id": O, "no": "0000", "note": "Less spicy. No onion", "since": since, "dishes": "2 Veg thali, 1 Rajma chawal"}],
            "status": "kitchen_new", "buttons": [{"do": "open", "words": "See the order"}], "receipt": receipt, "version": since, "waiting": 1, "kitchen_id": K, **message}}]

    def ok(self, **o):
        nothing_about_the_customer(self.ring(**o), self.NOW)

    def refused(self, sends, why):
        with self.assertRaisesRegex(AssertionError, why):
            nothing_about_the_customer(sends, self.NOW)

    def test_a_receipt_that_holds_345_by_chance_is_let_through(self):
        self.ok(receipt="65477f0c-ee38-4a2e-ab39-373236109345")   # the one of CI run 53025665977

    def test_a_time_or_a_send_number_that_holds_345_by_chance_is_let_through(self):
        self.ok(at=self.NOW + 345, since=self.NOW - 3_450_000)   # at; and since, ends, the order's since, version and the end of step
        self.ok(send=345)

    def test_the_bill_or_the_customer_in_any_words_is_refused(self):
        for key, leak in (("body", "Keep ₹345 ready."), ("title", "Asha"), ("url", "/kitchen/?to=9876500009"), ("new_field", "Flat 4, Green Park"), ("total_paise", 34500), ("no", "0345")):
            self.refused(self.ring(**{key: leak}), "345|Asha|98765|Flat 4")
        r = self.ring(); r[0]["orders"] = [{**r[0]["message"]["orders"][0], "address": "Flat 4"}]; self.refused(r, "Flat 4")   # beside the message too
        r = self.ring(); r[0]["message"]["orders"][0]["customer"] = "Asha"; self.refused(r, "Asha")
        r = self.ring(); r[0]["message"]["buttons"][0]["amount"] = 345; self.refused(r, "345")

    def test_the_bill_in_the_place_of_a_time_a_receipt_or_a_step_is_refused(self):
        for o in ({"at": 34500}, {"version": 34500}, {"ends": 34500}, {"since": 34500}, {"at": str(self.NOW)}, {"send": "345"}, {"send": -345}, {"send": True},
                  {"receipt": "345"}, {"receipt": "Asha 9876500009"}, {"receipt": "00000000-0000-0000-0000-000000000345"}, {"receipt": None},
                  {"step": f"{O}:34500"}, {"step": f"Asha:{self.NOW}"}, {"step": f"{O}:{self.NOW}:345"}, {"ends": self.NOW + 345}):
            self.refused(self.ring(**o), "is not as the database makes it")
        r = self.ring(); r[0]["message"]["orders"][0]["since"] = 34500; self.refused(r, "is not as the database makes it")
        r = self.ring(); r[0]["message"]["send"] = 345; self.refused(r, "is not as the database makes it")   # not the send it came with


if __name__ == "__main__":
    unittest.main()
