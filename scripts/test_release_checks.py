# System design review, 24 Dec 2026: what stands between a release and the customers. Run: python3 -m unittest scripts/test_release_checks.py
import os, re, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_calls, server_level, what_is_live
from test_schema import TOKEN


# Story 2052. The web app calls these 23 functions, and no migration file makes them, on purpose: the owner's word of 23 Dec 2026 is that a release
# must not carry the AI part's database files to production before he says so (supabase/ai/README.md). scripts/ai_sql.sh lays them on a test server by hand.
# So a database made from the migration files alone (the DB job) does not have them. Only that is let through, for exactly these names, in app/src:
#   - one of them missing in the database: accepted;
#   - one of them in the database: checked like any other function (arguments, and that an app may run it);
#   - any other function missing: fails, as before. Calls from supabase/functions and the columns are checked as before.
# A name must leave this list when a migration file makes its function, or when app/src no longer calls it: the inventory test below fails then.
# The strict check for a release, scripts/check_calls.py, does not read this list.
UNRELEASED = {   # function: the file that makes it
    "admin_menu_ai_v1": "supabase/ai/120_admin_dish.sql", "dish_ai_save_v1": "supabase/ai/120_admin_dish.sql",
    "admin_pins_v1": "supabase/ai/130_admin_city.sql", "admin_riders_ai_v1": "supabase/ai/130_admin_city.sql", "admin_risk_v1": "supabase/ai/130_admin_city.sql",
    "door_spot_set_v1": "supabase/ai/130_admin_city.sql", "rider_spots_v1": "supabase/ai/130_admin_city.sql",
    "admin_seats_v1": "supabase/ai/140_who_decides.sql", "candidate_place_remove_v1": "supabase/ai/100_reasons_and_missed.sql",
    "kitchen_ai_v1": "supabase/ai/110_kitchen.sql", "kitchen_left_save_v1": "supabase/ai/110_kitchen.sql",
    "kitchen_buy_v1": "supabase/ai/150_packed_and_shopping.sql", "kitchen_pack_on_v1": "supabase/ai/150_packed_and_shopping.sql",
    "my_pack_photo_v1": "supabase/ai/150_packed_and_shopping.sql", "pack_say_v1": "supabase/ai/150_packed_and_shopping.sql",
    "kitchen_later_v1": "supabase/ai/170_later_order.sql", "later_offer_v1": "supabase/ai/170_later_order.sql", "my_later_v1": "supabase/ai/170_later_order.sql",
    "save_nudge_line_v1": "docs/ai-plan/sql/7/002_save_nudge_line_v1.sql", "answer_nudge_line_v1": "docs/ai-plan/sql/7/003_answer_nudge_line_v1.sql",
    "candidate_place_add_v1": "docs/ai-plan/sql/9/003_candidate_places_fns.sql", "lost_demand_add_v1": "docs/ai-plan/sql/A1/002_lost_demand_add_v1.sql",
    "set_decision_seat_v1": "docs/ai-plan/sql/F4/001_decision_seats.sql",
}
MIGRATIONS = (("app", "supabase", "migrations"), ("supabase", "migrations"))
MAKES = lambda name: re.compile(rf'create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?"?{name}\b', re.I)


def wrong_for_now(found, have, app):
    """check_calls.wrong, without the documented functions that this database does not have. Only for the app's own calls."""
    return check_calls.wrong({n: uses for n, uses in found.items() if not (app and n in UNRELEASED and n not in have)}, have, app)


def text(*path):
    with open(os.path.join(check_calls.ROOT, *path), errors="ignore") as f:
        return f.read()


class Level(unittest.TestCase):
    ENV = {"VITE_SUPABASE_URL": "https://x.test", "VITE_SUPABASE_ANON_KEY": "k"}

    def go(self, answer, env=None):
        said = []
        def has(url, key):
            if isinstance(answer, Exception): raise answer
            return answer
        return server_level.main(self.ENV if env is None else env, has, said.append), said[0]

    def test_a_server_that_is_older_than_the_page_stops_the_release(self):
        n = server_level.needs()
        self.assertEqual([self.go(n)[0], self.go(n + 1)[0], self.go(n - 1)[0]], [0, 0, 1])
        self.assertIn("Run the database files first", self.go(n - 1)[1])

    def test_no_answer_and_no_address_stop_it_too(self):
        self.assertEqual((self.go(TimeoutError())[0], self.go(9, {})[0]), (1, 1))


class Live(unittest.TestCase):
    def test_what_is_missing_left_over_and_different(self):
        here = {"tables": {"a": "1", "b": "2"}, "jobs": {"tick": "x"}}
        there = {"tables": {"b": "3", "c": "4"}, "jobs": None}
        self.assertEqual(what_is_live.compare(here, there), [("jobs", "only here", "tick"), ("tables", "only here", "a"), ("tables", "only there", "c"), ("tables", "different", "b")])
        self.assertEqual(what_is_live.compare(here, here), [])


class Calls(unittest.TestCase):
    def test_a_call_is_found_with_its_arguments_however_it_is_written(self):
        d = tempfile.mkdtemp()
        open(os.path.join(d, "a.ts"), "w").write('await c.rpc("one_v1", { p_a: 1, p_b });\nfetch(`${url}/rest/v1/rpc/two_v1`, {});\nfetch(`${url}/rest/v1/rpc/four_v1`, { method: "POST", body: JSON.stringify({ p_x: 1, p_y: b?.z ?? null }) });\nrpc("three_v1", {});\n')
        open(os.path.join(d, "a.test.ts"), "w").write('c.rpc("not_this_one")')
        self.assertEqual({k: [a for _, a in v] for k, v in check_calls.calls(d).items()}, {"one_v1": [("p_a", "p_b")], "two_v1": [()], "three_v1": [()], "four_v1": [("p_x", "p_y")]})

    def test_the_columns_and_the_live_filters_are_found_too(self):
        d = tempfile.mkdtemp()
        open(os.path.join(d, "a.ts"), "w").write('const COLS = "id, status, total_paise";\nc.from("orders").select(COLS).eq("a", 1);\nc.from("riders").select("user_id, name");\nc.from("menu_items").delete().eq("id", 1);\nx.on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `kitchen_id=eq.${k}` });\n')
        self.assertEqual(sorted(check_calls.columns_asked(d)), [("orders", "id"), ("orders", "kitchen_id"), ("orders", "status"), ("orders", "total_paise"), ("riders", "name"), ("riders", "user_id")])

    def test_what_is_wrong(self):
        have = {"one_v1": [(["p_a", "p_b"], 1, True)], "inside_v1": [([], 0, False)]}
        w = check_calls.wrong({"one_v1": {("f:1", ("p_a",)), ("f:2", ("p_c",)), ("f:3", ("p_b",))}, "gone_v1": {("f:4", ())}, "inside_v1": {("f:5", ())}}, have, True)
        self.assertEqual([x.split(":")[0] for x in w], ["gone_v1", "inside_v1", "one_v1"])
        self.assertIn("p_c", w[2])

    @unittest.skipUnless(TOKEN and (os.environ.get("GOSERVE_LOCAL_DB") or os.environ.get("GS_DB_URL")), "needs a local database with every file")
    def test_every_call_of_the_page_and_of_the_functions_is_in_the_files(self):
        have = check_calls.functions()
        root = check_calls.ROOT
        self.assertEqual(wrong_for_now(check_calls.calls(os.path.join(root, "app", "src")), have, True), [])
        self.assertEqual(wrong_for_now(check_calls.calls(os.path.join(root, "supabase", "functions")), have, False), [])
        real = check_calls.columns()
        for f in (("app", "src"), ("supabase", "functions")):
            self.assertEqual({k: v for k, v in check_calls.columns_asked(os.path.join(root, *f)).items() if k not in real}, {})


class Unreleased(unittest.TestCase):
    """Story 2052. No database: the edges of the list above."""
    ROOT = check_calls.ROOT
    ONE = "kitchen_ai_v1"
    USE = {("lib/aiKitchen.ts:22", ("p_day",))}

    def test_the_list_is_the_23_and_every_one_is_made_by_its_file_called_by_the_app_and_in_no_migration(self):
        self.assertEqual(len(UNRELEASED), 23)
        called = check_calls.calls(os.path.join(self.ROOT, "app", "src"))
        released = "\n".join(text(*d, f) for d in MIGRATIONS for f in sorted(os.listdir(os.path.join(self.ROOT, *d))) if f.endswith(".sql"))
        for name, source in UNRELEASED.items():
            self.assertTrue(source.startswith(("supabase/ai/", "docs/ai-plan/sql/")), source)
            self.assertRegex(text(source), MAKES(name), f"{source} does not make {name}")
            self.assertIn(name, called, f"{name}: app/src does not call it any more, take it out of UNRELEASED")
            self.assertNotRegex(released, MAKES(name), f"{name}: a migration file makes it now, take it out of UNRELEASED")

    def test_a_listed_function_that_the_database_lacks_is_let_through_for_the_app_only(self):
        self.assertEqual(wrong_for_now({self.ONE: self.USE}, {}, True), [])
        self.assertEqual(len(wrong_for_now({self.ONE: self.USE}, {}, False)), 1)   # a server function that calls it is told

    def test_a_listed_function_that_is_there_is_checked_like_any_other(self):
        self.assertIn("called with p_day", wrong_for_now({self.ONE: self.USE}, {self.ONE: [(["p_other"], 0, True)]}, True)[0])
        self.assertIn("no app may run it", wrong_for_now({self.ONE: self.USE}, {self.ONE: [(["p_day"], 0, False)]}, True)[0])
        self.assertEqual(wrong_for_now({self.ONE: self.USE}, {self.ONE: [(["p_day"], 0, True)]}, True), [])

    def test_any_other_missing_function_still_fails(self):
        self.assertEqual(wrong_for_now({self.ONE: self.USE, "kitchen_ai_v2": {("f:1", ())}, "orders_new_v1": {("f:2", ())}}, {}, True), ["kitchen_ai_v2: in no file of ours (f:1)", "orders_new_v1: in no file of ours (f:2)"])

    def test_with_the_app_as_it_is_only_the_23_are_let_through(self):
        called = check_calls.calls(os.path.join(self.ROOT, "app", "src"))
        there = {n: [(sorted({a for _, args in uses for a in args}), 99, True)] for n, uses in called.items()}   # a database that has every function the app calls
        self.assertEqual(check_calls.wrong(called, there, True), [])
        without = {n: v for n, v in there.items() if n not in UNRELEASED}   # the migration-only database
        self.assertEqual(wrong_for_now(called, without, True), [])
        self.assertEqual(len(check_calls.wrong(called, without, True)), 23)   # the strict check still names all 23
        one_more = sorted(n for n in without if n not in UNRELEASED)[0]
        self.assertEqual(wrong_for_now(called, {n: v for n, v in without.items() if n != one_more}, True), [f"{one_more}: in no file of ours ({sorted(called[one_more])[0][0]})"])


if __name__ == "__main__":
    unittest.main()
