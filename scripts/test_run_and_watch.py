# System design review, 24 Dec 2026 (20261225200000_run_and_watch.sql): the server says when something stands still, one question at the start of an app, the story of one order, the nightly tidy.
# Every check ends in ROLLBACK. Run: set -a; . ~/Desktop/Secrets/infrastructure_and_cloud/02_databases.env; set +a; python3 -m unittest scripts/test_run_and_watch.py
import json, os, re, sys, unittest
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from test_schema import TOKEN, sql
import test_notices as N
from test_order_tracking import CUST, K, O, RIDER, who

ADM = N.ADM


def one(*steps, final):
    r = sql("begin; " + "; ".join([s for x in steps for s in (x if isinstance(x, list) else [x])] + [f"select {final}"]) + "; rollback;")
    assert isinstance(r, list), r
    return r[-1]


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class IsItAllRight(unittest.TestCase):
    ran = "insert into job_runs (name, ran_at) values ('tick', now()) on conflict (name) do update set ran_at = now(), last_error_at = null"
    state = staticmethod(lambda *s: N.run(IsItAllRight.ran, *s, final="system_ok_v1() as s")["s"])

    def test_all_right(self):
        self.assertEqual(self.state(), {"ok": True, "wrong": []})

    def test_the_clock_stands_still_or_a_part_of_it_fails(self):
        self.assertEqual(self.state("update job_runs set ran_at = now() - interval '91 seconds'")["wrong"], ["clock"])
        self.assertEqual(self.state("delete from job_runs")["wrong"], ["clock"])
        self.assertEqual(self.state("update job_runs set last_error_at = now()")["wrong"], ["jobs"])

    def test_alerts_that_wait_and_do_not_leave(self):
        self.assertEqual(self.state(N.dev(N.COOK, "kitchen"), N.order(), N.TICK, "update notice_sends set made_at = now() - interval '61 seconds'")["wrong"], ["alerts"])
        self.assertTrue(self.state(N.dev(N.COOK, "kitchen"), N.order(), N.TICK, "update notice_sends set made_at = now() - interval '61 seconds', sent_at = now()")["ok"])

    def test_an_order_that_should_have_ended_by_itself(self):
        self.assertEqual(self.state(N.order(), N.AGE(33))["wrong"], ["orders"])

    def test_only_the_health_function_asks(self):
        for role in ("anon", "authenticated"):
            for f in ("system_ok_v1()", "tidy_v1()", "schema_print_v1()"):
                self.assertIn("permission denied", str(sql(f"begin; set local role {role}; select {f}; rollback;")), (role, f))


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class OneQuestion(unittest.TestCase):
    def ask(self, *steps, p="{}"):
        return one(*steps, "set local role anon", final=f"app_status_v1('{p}') as s")["s"]

    def test_the_switches_and_a_stop(self):
        s = self.ask("update settings set value = 'true' where name in ('otp_login_on', 'orders_paused')", "update settings set value = 'false' where name in ('google_login_on', 'email_login_on', 'pay_online_on')")
        self.assertEqual((s["login"], s["paused"], s["pay_online"], s["too_old"]), ({"otp": True, "google": False, "email": False}, True, False, False))

    def test_only_an_installed_build_below_the_least_one_is_too_old(self):
        least = "update settings set value = '{\"customer\": {\"android\": 12}}' where name = 'app_least'"
        old = [self.ask(least, p=json.dumps(p))["too_old"] for p in ({"app": "customer", "platform": "android", "build": 11}, {"app": "customer", "platform": "android", "build": "12"}, {"app": "customer", "platform": "ios", "build": 1}, {"app": "kitchen", "platform": "android", "build": 1}, {"app": "customer"}, {"build": "x"})]
        self.assertEqual(old, [True, False, False, False, False, False])

    def test_an_admin_stops_all_orders_and_nobody_else(self):
        import test_safe_doors as D
        go = lambda uid: [f"set local request.jwt.claims = '{json.dumps({'sub': uid, 'role': 'authenticated'})}'", "set local role authenticated", "insert into res (r) select admin_switch_v1('orders_paused', true)", "reset role"]
        r = D.run(f"insert into admins (user_id) values ('{D.OTHER}')", *go(D.ME), D.place("k1"), *go(D.OTHER), D.place("k2", address="Flat 9"), D.place("k1"))
        self.assertEqual([x.get("error", x.get("created", "ok")) for x in r["rs"]], ["not_allowed", True, "ok", "kill_switch", False], r)   # an order that exists is still answered


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class TheStory(unittest.TestCase):
    def test_one_list_from_every_part_with_who_did_it(self):
        r = N.run(N.dev(N.COOK, "kitchen"), N.dev(CUST, "customer"), N.order(), N.TICK, "update notice_sends set sent_at = now(), taken_at = now()", "select notice_heard_v1(id, receipt) from notice_sends", N.ask(N.COOK, f"act_on_order('{O}', 'accept', null)"),
                  f"insert into run_log (workflow, status, error, request_id, order_id) values ('fn:payments', 502, 'order_unavailable', 'r1', '{O}'), ('fn:orders', 201, null, 'r2', '{O}')", f"insert into riders (user_id, name) values ('{N.COOK2}', 'x') on conflict do nothing",
                  N.ask(ADM, f"order_story_v1('{O}')"), N.ask(N.COOK, f"order_story_v1('{O}')"), final="(select jsonb_agg(r order by i) from res) as rs")
        s, no = r["rs"][1], r["rs"][2]
        parts = [(x["part"], x["what"]) for x in s["lines"]]
        self.assertIn(("alert", "kitchen_ring"), parts, s)   # one line for the whole kitchen, so it carries no order; the story knows it rang for this one too
        self.assertIn(("server", "payments"), parts, s)
        self.assertNotIn(("server", "orders"), parts)   # what went well is not in the way
        self.assertIn(("alert", "step"), parts, s)
        self.assertTrue(any(p == "step" for p, _ in parts), s)
        self.assertEqual(sorted(s["lines"], key=lambda x: x["at"]), s["lines"])
        self.assertEqual(no["error"], "not_allowed")
        self.assertNotIn("9876500009", json.dumps(s))   # no number in it


@unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
class Tidy(unittest.TestCase):
    def test_old_lines_go_young_ones_stay_and_one_that_fails_stops_nobody(self):
        r = one("insert into run_log (workflow, created_at) values ('a', now() - interval '31 days'), ('b', now() - interval '29 days')", "insert into notice_devices (person, app, kind, address, dead_at) values ('x', 'customer', 'web', 'gone', now() - interval '31 days'), ('x', 'customer', 'web', 'new', now())",
                "alter table admin_log rename to admin_log_away", "create temp table t as select tidy_v1() as d", final="(select d from t) as d, (select string_agg(workflow, '') from run_log where workflow in ('a', 'b')) as left, (select last_error is not null from job_runs where name = 'tidy') as said")
        self.assertEqual((r["left"], r["d"]["run_log"] >= 1, r["d"]["dead_phones"], r["said"]), ("b", True, 1, True), r)
        self.assertIn("does not exist", r["d"]["admin_log"])


class TheLevel(unittest.TestCase):
    @unittest.skipUnless(TOKEN, "SUPABASE_ACCESS_TOKEN not set")
    def test_the_page_never_needs_more_than_these_files_give(self):
        needs = __import__("server_level").needs()
        self.assertLessEqual(needs, one(final="server_level_v1() as n")["n"])

    def test_the_release_asks_the_server_before_the_page_goes_out(self):
        for f, url in (("deploy-app.yml", "PROD_VITE_SUPABASE_URL"), ("deploy-dev.yml", "VITE_SUPABASE_URL")):
            with open(os.path.join(ROOT, ".github", "workflows", f)) as h:
                t = h.read()
            self.assertIn("python3 scripts/server_level.py", t, f)
            self.assertLess(t.index("server_level.py"), t.index("wrangler-action" if f == "deploy-app.yml" else "vercel@" if "vercel@" in t else "vercel deploy"), f)


if __name__ == "__main__":
    unittest.main()
