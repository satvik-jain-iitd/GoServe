# System design review, 24 Dec 2026: what stands between a release and the customers. Run: python3 -m unittest scripts/test_release_checks.py
import os, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_calls, server_level, what_is_live
from test_schema import TOKEN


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
        self.assertEqual(check_calls.wrong(check_calls.calls(os.path.join(root, "app", "src")), have, True), [])
        self.assertEqual(check_calls.wrong(check_calls.calls(os.path.join(root, "supabase", "functions")), have, False), [])
        real = check_calls.columns()
        for f in (("app", "src"), ("supabase", "functions")):
            self.assertEqual({k: v for k, v in check_calls.columns_asked(os.path.join(root, *f)).items() if k not in real}, {})


if __name__ == "__main__":
    unittest.main()
