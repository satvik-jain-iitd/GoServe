# Story #677: prod_backend_v2.py plans the missing v2 migrations in order and refuses dev. No network is used here.
# Run: python3 -m unittest scripts/test_prod_backend_v2.py
import contextlib, io, os, stat, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import prod_backend_v2 as p
import release_db

PROD = "prodprodprodprodprod"
V1, V2 = p.load("app/supabase/migrations"), p.load("supabase/migrations")
ALL = {m for _, m in V1 + V2 if m}


class Fake:
    """Stands in for the Management API and the prod functions: records every write."""
    def __init__(self, present, name="GoServe"):
        self.present, self.name, self.writes, self.secrets = set(present), name, [], {}

    def sql(self, ref, query):
        if query == p.PRESENT_SQL:
            return [{"m": m} for m in self.present]
        self.writes.append(("sql", query[:40]))
        return []

    def project_name(self, ref):
        return self.name

    def call(self, method, ref, path, body=None):
        if method == "GET":
            return {"/functions": [], "/secrets": [{"name": n} for n in self.secrets.get(ref, [])]}[path]
        self.writes.append((method, path))

    def get_auth(self, ref):
        return {"external_anonymous_users_enabled": True}


def run(fake, argv, vault=None):
    saved = (release_db.sql, release_db.project_name, release_db._call, release_db.get_auth, p.deploy, p.checks, p.VAULT)
    release_db.sql, release_db.project_name, release_db._call, release_db.get_auth = fake.sql, fake.project_name, fake.call, fake.get_auth
    p.deploy = lambda ref, n: fake.writes.append(("deploy", n))
    p.checks = lambda url, anon: True
    p.VAULT = vault or os.path.join(tempfile.mkdtemp(), "v.env")
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            p.main(argv, {"SUPABASE_GOSERVE_PROD_URL": f"https://{PROD}.supabase.co", "SUPABASE_GOSERVE_PROD_ANON_KEY": "anon"})
    finally:
        release_db.sql, release_db.project_name, release_db._call, release_db.get_auth, p.deploy, p.checks, p.VAULT = saved
    return out.getvalue()


class Plan(unittest.TestCase):
    def test_S1_the_plan_lists_exactly_the_missing_v2_files_in_order(self):
        have = {m for _, m in V1 if m} | {m for _, m in V2[:10]}
        plan = p.build_plan(PROD, "GoServe", V1, V2, have)
        self.assertEqual(plan["v2_missing"], [f for f, m in V2[10:] if m not in have])   # story 1845: sim_seed_12_kitchens only replaces sim_seed, which an earlier file made: never missing
        self.assertEqual(plan["v1_gaps"], [])

    def test_S2_nothing_missing_when_all_markers_are_there(self):
        self.assertEqual(p.build_plan(PROD, "GoServe", V1, V2, ALL), {"v1_gaps": [], "v2_missing": []})

    def test_S3_a_v1_gap_is_named(self):
        have = ALL - {m for f, m in V1 if f.startswith("0044")}
        self.assertEqual(p.build_plan(PROD, "GoServe", V1, V2, have)["v1_gaps"], ["0044_order_trace.sql"])

    def test_S4_refuses_dev_and_other_names(self):
        for ref, name in ((release_db.DEV_REF, "GoServe"), (PROD, "goserve-dev"), (PROD, "Something else")):
            with self.assertRaises(p.Refused):
                p.build_plan(ref, name, V1, V2, ALL)

    def test_S5_every_v2_file_names_one_object(self):
        self.assertEqual([f for f, m in V2 if m is None], [])

    def test_S6_markers(self):
        self.assertEqual(p.marker("-- c\ncreate table if not exists public.t (a int);"), "table:t")
        self.assertEqual(p.marker("create or replace function f(a text, b numeric(10,2) default 1) returns int as $$ x $$"), "function:f/2")
        self.assertEqual(p.marker("create function g() returns int as $$ x $$"), "function:g/0")
        self.assertEqual(p.marker("alter table orders add column if not exists bill jsonb;"), "column:orders.bill")
        self.assertEqual(p.marker("alter table orders drop constraint a_fkey;\nalter table orders add constraint a_new foreign key (x) references y (z);"), "constraint:a_new")   # story 880
        self.assertIsNone(p.marker("update t set a = 1;"))


class Functions(unittest.TestCase):
    def test_S7_all_14_functions_with_shared_files_and_no_tests(self):
        self.assertEqual(len(p.function_names()), 15)
        files = p.function_files("otp")
        self.assertIn("otp/index.ts", files)
        self.assertIn("_shared/runlog.ts", files)
        self.assertFalse([f for f in files if f.endswith(".test.ts")])

    def test_S7b_orders_and_coupons_get_the_quote_files_they_import(self):   # prod run, 29 Oct: orders stopped, "could not find quote/index.ts"
        for n in ("orders", "coupons"):
            files = p.function_files(n)
            self.assertIn("quote/index.ts", files)
            self.assertIn("quote/quote.ts", files)

    def test_S8_verify_jwt_follows_config(self):
        self.assertEqual([n for n in p.function_names() if not p.verify_jwt(n)], ["health", "payments", "push"])


class Main(unittest.TestCase):
    def test_S9_dry_run_writes_nothing_and_prints_no_value(self):
        fake = Fake({m for _, m in V1 if m})
        vault = os.path.join(tempfile.mkdtemp(), "v.env")
        out = run(fake, [], vault)
        self.assertEqual(fake.writes, [])
        self.assertFalse(os.path.exists(vault))
        self.assertIn("will deploy all 15", out)
        self.assertIn("20261028070000_coupon_by_code_session.sql", out)
        self.assertNotIn("123456", out)

    def test_S10_apply_runs_in_order_and_stops_on_a_v1_gap(self):
        fake = Fake(ALL - {m for f, m in V1 if f.startswith("0044")})
        with self.assertRaises(SystemExit):
            run(fake, ["--apply"])
        self.assertEqual(fake.writes, [])

    def test_S11_apply_order_and_fresh_secrets_in_the_vault_first(self):
        seen = [m for _, m in V1 + V2 if m]
        last = [m for _, m in V2 if m and seen.count(m) == 1][-1]   # story 1845: a file that only replaces a function an older file made shares its marker, so it is never the missing one
        fake = Fake({m for _, m in V1 if m} | {m for _, m in V2 if m and m != last})   # a file that only replaces a function (dispatch_stack) carries no marker, so it is never the one missing
        vault = os.path.join(tempfile.mkdtemp(), "v.env")
        out = run(fake, ["--apply"], vault)
        kinds = [w[0] for w in fake.writes]
        self.assertEqual(kinds[0], "sql")                      # the one missing migration first
        self.assertEqual(kinds[1:16], ["deploy"] * 15)         # then all functions
        self.assertEqual(kinds[16], "POST")                    # then the secrets
        self.assertEqual(os.stat(vault).st_mode & 0o777, 0o600)
        keys = [l.split("=")[0] for l in open(vault) if "=" in l]
        self.assertEqual(keys, ["PAYMENTS_WEBHOOK_SECRET", "PUSH_NOTIFY_SECRET", "MONEY_SECRET"])
        self.assertNotIn("OTP_FIXED_CODE", str(fake.writes))   # 24 Dec 2026: the code everybody knows is never set by a release
        for l in open(vault):
            if "=" in l:
                self.assertNotIn(l.strip().split("=")[1], out)  # no value is printed

class DroppedMarker(unittest.TestCase):
    """Story #1340: a marker that a later migration drops on purpose is not a missing migration (sim_groups made sim_clear_all(), sim_clear_in_slices dropped it)."""
    def test_S20_a_function_a_later_file_drops_does_not_make_its_file_missing(self):
        have = ALL - {"function:sim_clear_all/0"}
        self.assertEqual(p.build_plan(PROD, "GoServe", V1, V2, have)["v2_missing"], [])

    def test_S21_a_real_gap_is_still_named(self):
        gap = next(f for f, m in V2 if m == "function:early_friend_for/0" or (m and m.startswith("function:early_friend_for")))
        have = ALL - {m for f, m in V2 if f == gap}
        self.assertEqual(p.build_plan(PROD, "GoServe", V1, V2, have)["v2_missing"], [gap])

    def test_S22_functions_only_deploys_the_functions_and_writes_no_migration_secret_or_vault_row(self):
        fake = Fake(ALL - {m for f, m in V2[-1:]})
        out = run(fake, ["--apply", "--functions-only"])
        kinds = {w[0] for w in fake.writes}
        self.assertIn("deploy", kinds)
        self.assertNotIn("sql", kinds)
        self.assertNotIn("POST", kinds)
        self.assertIn("functions only", out)


class SecretGaps(unittest.TestCase):
    """Story #1191: a function secret name that dev has and prod lacks stops the release (VAPID_* were missing on prod for days)."""
    def test_S30_a_dev_secret_prod_lacks_is_named(self):
        self.assertEqual(p.secret_gaps(["VAPID_PUBLIC_KEY", "A_KEY"], ["A_KEY"], []), ["VAPID_PUBLIC_KEY"])

    def test_S31_names_the_script_sets_itself_and_supabase_names_are_not_gaps(self):
        self.assertEqual(p.secret_gaps(["OTP_FIXED_CODE", "PUSH_NOTIFY_SECRET", "SUPABASE_URL", "SUPABASE_DB_URL"], [], ["OTP_FIXED_CODE", "PUSH_NOTIFY_SECRET"]), [])

    def test_S32_apply_stops_before_any_write_when_there_is_a_gap(self):
        fake = Fake(ALL)
        fake.secrets = {release_db.DEV_REF: ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"], PROD: []}
        with self.assertRaises(SystemExit) as e:
            run(fake, ["--apply"])
        self.assertIn("VAPID_PUBLIC_KEY", str(e.exception))
        self.assertEqual(fake.writes, [])

    def test_S33_a_dry_run_only_prints_the_gap(self):
        fake = Fake(ALL)
        fake.secrets = {release_db.DEV_REF: ["VAPID_PUBLIC_KEY"], PROD: []}
        out = run(fake, [])
        self.assertIn("VAPID_PUBLIC_KEY", out)
        self.assertEqual(fake.writes, [])

    def test_S34_functions_only_also_stops_on_a_gap(self):
        fake = Fake(ALL)
        fake.secrets = {release_db.DEV_REF: ["VAPID_PUBLIC_KEY"], PROD: []}
        with self.assertRaises(SystemExit):
            run(fake, ["--apply", "--functions-only"])
        self.assertEqual(fake.writes, [])


class Story1909(unittest.TestCase):
    """Story #1909: the vault moved to project_credentials/goserve; a full run must never make a new secret over a live one; --migrations-only runs one file."""
    def test_T1_vault_path_finds_the_project_credentials_folder(self):
        home = tempfile.mkdtemp()
        d = os.path.join(home, "Desktop", "Secrets", "project_credentials", "goserve")
        os.makedirs(d)
        open(os.path.join(d, "05_goserve_prod_functions.env"), "w").write("PUSH_NOTIFY_SECRET=x\n")
        old, os.environ["HOME"] = os.environ["HOME"], home
        try:
            self.assertEqual(p.vault_path(), os.path.join(d, "05_goserve_prod_functions.env"))
        finally:
            os.environ["HOME"] = old

    def test_T2_dry_run_with_both_fresh_keys_in_the_vault_says_none(self):
        v = os.path.join(tempfile.mkdtemp(), "v.env")
        open(v, "w").write("PAYMENTS_WEBHOOK_SECRET=a\nPUSH_NOTIFY_SECRET=b\nMONEY_SECRET=c\n")
        self.assertIn("not yet in the vault file: none", run(Fake(ALL), [], vault=v))

    def test_T3_apply_refuses_to_remake_a_secret_prod_already_has(self):
        fake = Fake(ALL)
        fake.secrets = {PROD: ["PAYMENTS_WEBHOOK_SECRET", "PUSH_NOTIFY_SECRET"]}
        v = os.path.join(tempfile.mkdtemp(), "v.env")
        with self.assertRaises(SystemExit) as e:
            run(fake, ["--apply"], vault=v)
        self.assertIn(v, str(e.exception))
        self.assertEqual([w for w in fake.writes if w[0] in ("POST", "sql")], [])
        self.assertFalse(os.path.exists(v))

    def _fake_missing(self, n=2):
        return Fake(ALL - {m for f, m in V2[-n:] if m})

    def test_T4_migrations_only_dry_run_names_the_file_and_marker_and_writes_nothing(self):
        fake = self._fake_missing(1)
        out = run(fake, ["--migrations-only", "--file", V2[-1][0]])
        self.assertIn(V2[-1][0], out)
        self.assertEqual(fake.writes, [])

    def test_T5_migrations_only_apply_runs_that_one_file_and_nothing_else(self):
        fake = self._fake_missing(1)
        run(fake, ["--migrations-only", "--file", V2[-1][0], "--apply"])
        self.assertEqual([w[0] for w in fake.writes], ["sql"])

    def test_T6_migrations_only_refuses_a_file_that_is_not_the_next_missing_one(self):
        fake = self._fake_missing(2)
        with self.assertRaises(SystemExit):
            run(fake, ["--migrations-only", "--file", V2[-1][0], "--apply"])
        self.assertEqual(fake.writes, [])

    def test_T7_migrations_only_needs_a_file(self):
        with self.assertRaises(SystemExit):
            run(self._fake_missing(1), ["--migrations-only"])


class Story1927(unittest.TestCase):
    """Story: --only <function> with --functions-only deploys that one function and nothing else."""
    def test_U1_only_deploys_the_one_named_function(self):
        fake = Fake(ALL)
        run(fake, ["--apply", "--functions-only", "--only", "push"])
        self.assertEqual([w for w in fake.writes if w[0] == "deploy"], [("deploy", "push")])

    def test_U2_an_unknown_name_is_refused_before_any_write(self):
        fake = Fake(ALL)
        with self.assertRaises(SystemExit):
            run(fake, ["--apply", "--functions-only", "--only", "nope"])
        self.assertEqual(fake.writes, [])

    def test_U3_only_without_functions_only_is_refused(self):
        fake = Fake(ALL)
        with self.assertRaises(SystemExit):
            run(fake, ["--apply", "--only", "push"])
        self.assertEqual(fake.writes, [])

    def test_U4_the_dry_run_names_the_one_function(self):
        out = run(Fake(ALL), ["--functions-only", "--only", "push"])
        self.assertIn("will deploy only push", out)


class NoPendingFileIsSkipped(unittest.TestCase):
    """Release, 1 Jan 2027: four of the 20 new files named an object an older file had made, so the tool took them as already run."""
    # what prod has today under the names those files used to be checked by (read on prod, read only)
    SHADOWS = {"constraint:order_alarms_kind_check", "constraint:payments_status_check", "function:kitchen_handover/1"}

    def test_all_new_files_are_listed_in_order_and_one_by_one(self):
        v2 = p.load("supabase/migrations")
        new = [f for f, _ in v2 if f >= "20261224"]
        self.assertGreaterEqual(len(new), 20)
        marks = dict(v2)
        old = {m for f, m in v2 if f < "20261224" and m}
        for k in range(len(new)):
            present = old | self.SHADOWS | {marks[f] for f in new[:k]}
            if k >= 17:   # Postgres gives the column check of 20261226110000 this name
                present.add("constraint:orders_cancel_code_check")
            plan = p.build_plan("prodref", "GoServe", [], v2, present)
            self.assertEqual([f for f in plan["v2_missing"] if f >= "20261224"], new[k:], f"after {k} files")


if __name__ == "__main__":
    unittest.main()
