#!/usr/bin/env python3
"""OWNER-RUN (story #677). Puts backend v2 on the PROD project: the missing v2 migrations, all functions, the function secrets, the push vault pair, then checks.
Dry run by default: it only reads and prints the plan (names only, never a secret value). --apply writes. Stops at the first error.
It refuses goserve-dev and any project not named GoServe. The Management API is used for everything (no supabase CLI).
The prod address comes from SUPABASE_GOSERVE_PROD_URL (vault 02_databases.env), the token from SUPABASE_ACCESS_TOKEN.
Fresh secrets are written to the vault file 05_goserve_prod_functions.env first, then sent. Usage: prod_backend_v2.py [--apply] [--functions-only [--only <function>]] | --migrations-only --file <name> [--apply]
--migrations-only: one named migration, the next missing one in order; never a function, secret, vault row or auth change. --apply always needs the owner's own yes, per file; the tool cannot know it."""
import glob, json, os, re, secrets, sys, time, tomllib, urllib.error, urllib.request, uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vault as gsvault   # the keys live in ~/Desktop/Secrets/goserve/goserve.env; the shell environment is only an override
import release_db   # one place for the API call, the project name and the dev ref

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
FUNCS = os.path.join(ROOT, "supabase", "functions")
def vault_path():
    """Story #1909: the fresh-secret file. The vault moved to project_credentials/goserve; the older places stay as fallbacks. If none exists, the new place is the one it would be made in."""
    root = os.path.expanduser("~/Desktop/Secrets")
    paths = [os.path.join(root, *d, "05_goserve_prod_functions.env") for d in (("project_credentials", "goserve"), ("goserve",), ())]
    return next((p for p in paths if os.path.exists(p)), paths[0])


VAULT = vault_path()
# 24 Dec 2026: the fixed sign-in code (OTP_FIXED_CODE) is not set here any more: it opened any account. Whoever needs it on prod sets it by hand, with the numbers it may open (OTP_TEST_NUMBERS).
FRESH = ("PAYMENTS_WEBHOOK_SECRET", "PUSH_NOTIFY_SECRET", "MONEY_SECRET")   # never the dev value: generated here
SUPERSEDED = {"0023_one_kitchen_per_staff.sql"}   # its index is dropped by the v2 staff_many_kitchens migration, so a good prod does not have it
# PUSH_PROVIDER and PAYMENTS_PROVIDER stay unset on prod: unset means the fake adapters, as the code defaults (push.ts, gateway.ts)


class Refused(Exception):
    pass


def _args(s):
    """Number of parameters in a function's argument text (pg_proc.pronargs counts defaults too)."""
    if not s.strip():
        return 0
    depth, n = 0, 1
    for c in s:
        depth += c in "(["
        depth -= c in ")]"
        n += c == "," and depth == 0
    return n


MARKERS = [   # (kind, regex): the first create or alter in a file names one object that proves the file ran
    ("table", r"create\s+(?:table|view)\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)"),
    ("function", r"create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?(\w+)\s*\(((?:[^()]|\([^()]*\))*)\)"),
    ("index", r"create\s+(?:unique\s+)?index\s+(?:if\s+not\s+exists\s+)?(\w+)"),
    ("policy", r"create\s+policy\s+(\w+)"),
    ("constraint", r"alter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?\w+\s+add\s+constraint\s+(\w+)"),
    ("column", r"alter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?(\w+)\s+add\s+column\s+(?:if\s+not\s+exists\s+)?(\w+)"),
]


def marker(sql):
    """'table:x', 'function:name/nargs', 'index:x', 'policy:x' or 'column:t.c' for the first object a file makes, or None."""
    s = re.sub(r"--[^\n]*", "", sql)
    best = None
    for kind, rx in MARKERS:
        m = re.search(rx, s, re.I)
        if m and (best is None or m.start() < best[0].start()):
            best = (m, kind)
    if best is None:
        return None
    m, kind = best
    if kind == "function":
        return f"function:{m.group(1)}/{_args(m.group(2))}"
    if kind == "column":
        return f"column:{m.group(1)}.{m.group(2)}"
    return f"{kind}:{m.group(1)}"


DROP_RX = r"drop\s+function\s+(?:if\s+exists\s+)?(?:public\.)?(\w+)\s*\(((?:[^()]|\([^()]*\))*)\)"


def dropped_later(folder="supabase/migrations"):
    """Story #1340: {file: {marker: the later file that drops it}}. A file whose marker is dropped by a later file that prod HAS (sim_groups made sim_clear_all(), sim_clear_in_slices
    dropped it) is not missing. If the dropping file is missing too, both run, in order."""
    files = sorted(glob.glob(os.path.join(ROOT, folder, "*.sql")))
    texts = [re.sub(r"--[^\n]*", "", open(f).read()) for f in files]
    out = {}
    for i, f in enumerate(files):
        later = {}
        for g, t in zip(files[i + 1:], texts[i + 1:]):
            for m in re.finditer(DROP_RX, t, re.I):
                later.setdefault(f"function:{m.group(1)}/{_args(m.group(2))}", os.path.basename(g))   # the marker -> the file that drops it
        out[os.path.basename(f)] = later
    return out


# The first object of these files was made by an older file too, so it proves nothing. Each is checked by a table only that file makes.
OWN_MARKER = {
    "20261225120000_order_ends.sql": "table:order_riders",
    "20261225130000_money_owed.sql": "table:refunds",
    "20261225150000_cash_book.sql": "table:money_log",
    "20261227120000_admin_day.sql": "table:admin_answers",   # its constraint has the name Postgres gives the column check of 20261226110000
    "20270102110000_order_cap_100.sql": "body:order_cap_100",   # it makes no object; it changes a number inside place_order_v2 (PRESENT_SQL reads it)
}


def load(folder):
    return [(os.path.basename(f), OWN_MARKER.get(os.path.basename(f)) or marker(open(f).read())) for f in sorted(glob.glob(os.path.join(ROOT, folder, "*.sql")))]


def build_plan(ref, name, v1, v2, present):
    """What is missing, from files [(name, marker)] and the set of markers found on prod. Refuses dev and any project not called GoServe."""
    if ref == release_db.DEV_REF:
        raise Refused("this is goserve-dev. This script is for the production project only.")
    if "goserve" not in name.lower() or "dev" in name.lower():
        raise Refused(f"the project name is {name!r}; the prod project is called GoServe. Check SUPABASE_GOSERVE_PROD_URL.")
    later, mark = dropped_later(), dict(v2)
    return {"v1_gaps": [f for f, m in v1 if m and m not in present and f not in SUPERSEDED],
            "v2_missing": [f for f, m in v2 if m is None or (m not in present and not (later.get(f, {}).get(m) and mark.get(later[f][m]) in present))]}


PRESENT_SQL = ("select 'table:' || table_name as m from information_schema.tables where table_schema = 'public' "
               "union all select 'column:' || table_name || '.' || column_name from information_schema.columns where table_schema = 'public' "
               "union all select 'function:' || p.proname || '/' || p.pronargs from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' "
               "union all select 'index:' || indexname from pg_indexes where schemaname = 'public' "
               "union all select 'policy:' || policyname from pg_policies "
               "union all select 'constraint:' || conname from pg_constraint where connamespace = 'public'::regnamespace "
               "union all select 'body:order_cap_100' from pg_proc where proname = 'place_order_v2' and prosrc like '%>= 100 then%'")


def secret_gaps(dev_names, prod_names, will_set):
    """Story #1191: the function secret names dev has that prod lacks and this script does not set. SUPABASE_* are given by the platform. Names only, never a value."""
    return sorted(n for n in set(dev_names) - set(prod_names) - set(will_set) if not n.startswith("SUPABASE_"))


def present(ref):
    return {r["m"] for r in release_db.sql(ref, PRESENT_SQL)}


def function_names():
    return sorted(d for d in os.listdir(FUNCS) if os.path.isdir(os.path.join(FUNCS, d)) and not d.startswith("_"))


def verify_jwt(name):
    cfg = tomllib.load(open(os.path.join(ROOT, "supabase", "config.toml"), "rb"))
    return cfg.get("functions", {}).get(name, {}).get("verify_jwt", True)


def function_files(name):
    """Every .ts file under supabase/functions, no tests, as paths relative to it: a function may import a sibling (orders and coupons use quote/); the bundler takes what the entrypoint imports."""
    return [os.path.relpath(p, FUNCS) for p in sorted(glob.glob(os.path.join(FUNCS, "**", "*.ts"), recursive=True)) if not p.endswith(".test.ts")]


def multipart(meta, files):
    b = uuid.uuid4().hex
    parts = [f'--{b}\r\nContent-Disposition: form-data; name="metadata"\r\nContent-Type: application/json\r\n\r\n{json.dumps(meta)}\r\n'.encode()]
    for rel in files:
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="{rel}"\r\nContent-Type: application/typescript\r\n\r\n'.encode()
                     + open(os.path.join(FUNCS, rel), "rb").read() + b"\r\n")
    return b"".join(parts) + f"--{b}--\r\n".encode(), f"multipart/form-data; boundary={b}"


def deploy(ref, name):
    body, ctype = multipart({"name": name, "entrypoint_path": f"{name}/index.ts", "verify_jwt": verify_jwt(name)}, function_files(name))
    req = urllib.request.Request(f"{release_db.API}/{ref}/functions/deploy?slug={name}", data=body, method="POST",
                                 headers={"Authorization": f"Bearer {gsvault.setting(os.environ, 'SUPABASE_ACCESS_TOKEN', '02_databases.env')}", "Content-Type": ctype, "User-Agent": "goserve-release"})
    try:
        return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"deploy {name}: {e.code} {e.read().decode()[:300]}")


def read_vault():
    out = {}
    if os.path.exists(VAULT):
        for line in open(VAULT):
            k, _, v = line.strip().partition("=")
            if k and not k.startswith("#"):
                out[k] = v
    return out


def ensure_fresh(vault):
    """Generate the missing fresh secrets and write them to the vault file BEFORE anything is sent. Returns the names it made."""
    made = [k for k in FRESH if not vault.get(k)]
    if made:
        fd = os.open(VAULT, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
        with os.fdopen(fd, "a") as f:
            f.write(f"# {time.strftime('%Y-%m-%d %H:%M')} goserve prod functions (story #677)\n")
            for k in made:
                vault[k] = secrets.token_hex(32)
                f.write(f"{k}={vault[k]}\n")
        os.chmod(VAULT, 0o600)
    return made


def get(url, key, path="", body=None):
    req = urllib.request.Request(url + path, data=json.dumps(body).encode() if body is not None else None, method="POST" if body is not None else "GET",
                                 headers={"apikey": key, "Authorization": "Bearer " + key, "Content-Type": "application/json", "User-Agent": "goserve-release"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read())
        except ValueError:
            return e.code, None


def checks(url, anon):
    s, h = get(url, anon, "/functions/v1/health")
    ok = s == 200 and (h or {}).get("ok") is True
    print("health:", "ok" if ok else f"FAILED {s} {h}")
    s, o = get(url, anon, "/functions/v1/otp/send", {"phone": "9999999999"})   # the anon key is no user: the contract answer is 401 unauthorized, no SMS, no row
    ok2 = s == 401 and (o or {}).get("ok") is False and (o or {}).get("error") == "unauthorized"
    print("otp/send contract (401 unauthorized, ok false):", "ok" if ok2 else f"FAILED {s} {o}")
    return ok and ok2


def main(argv, env=os.environ):
    url = gsvault.setting(env, "SUPABASE_GOSERVE_PROD_URL", "02_databases.env")
    ref = release_db.ref_from_url(url)
    try:
        name = release_db.project_name(ref) if ref != release_db.DEV_REF else ""
        v1, v2 = load("app/supabase/migrations"), load("supabase/migrations")
        plan = build_plan(ref, name, v1, v2, present(ref))
    except Refused as e:
        sys.exit(f"Refused: {e}")
    funcs = function_names()
    if "--only" in argv:   # story #1927: one function, with --functions-only; an unknown name or no --functions-only is refused before any call
        i = argv.index("--only")
        one = argv[i + 1] if i + 1 < len(argv) else None
        if "--functions-only" not in argv or one not in funcs:
            sys.exit(f"Refused: --only <function> needs --functions-only and a name from {funcs}.")
        funcs = [one]
    have_funcs = sorted(f["slug"] for f in release_db._call("GET", ref, "/functions"))
    have_secrets = sorted(s["name"] for s in release_db._call("GET", ref, "/secrets"))
    want = [*FRESH]
    vault = read_vault()
    mig_only = "--migrations-only" in argv   # story #1909: one migration file, nothing else
    if mig_only:
        want_file = argv[argv.index("--file") + 1] if "--file" in argv and argv.index("--file") + 1 < len(argv) else None
        if not want_file:
            sys.exit("Refused: --migrations-only needs --file <name>, one migration per call.")
        if not plan["v2_missing"] or plan["v2_missing"][0] != want_file:
            sys.exit(f"Refused: {want_file} is not the next missing migration. Next is: {(plan['v2_missing'] or ['none'])[0]}.")
        mark = dict(v2).get(want_file)
        print(f"Prod project {name!r} ({ref}). Migrations only: would run {want_file}; marker expected on prod after: {mark}.")
        if "--apply" not in argv:
            print("Dry run. Nothing written. --apply only after the owner's own yes for this one file. No function, secret, vault row or auth change is made.")
            return
        try:
            release_db.sql(ref, open(os.path.join(ROOT, "supabase", "migrations", want_file)).read())
        except Exception as e:
            sys.exit(f"STOPPED at migration {want_file}: {e}")
        print("applied", want_file)
        print("marker now on prod:", mark in present(ref) if mark else "n/a (no marker)")
        return
    gaps = secret_gaps([x["name"] for x in release_db._call("GET", release_db.DEV_REF, "/secrets")], have_secrets, want)
    print(f"Prod project {name!r} ({ref}).")
    print(f"v1 migrations: {len(v1)} files, gaps: {plan['v1_gaps'] or 'none'}")
    print(f"v2 migrations: {len(v2)} files, missing (in this order): {plan['v2_missing'] or 'none'}")
    will = f"only {funcs[0]}" if "--only" in argv else f"all {len(funcs)}: {funcs}"
    print(f"functions: deployed {have_funcs or 'none'}; will deploy {will}")
    print(f"secrets set now: {have_secrets or 'none'}; will set: {want}; fresh ones not yet in the vault file: {[k for k in FRESH if not vault.get(k)] or 'none'}")
    print("push vault pair (push_notify_url, push_notify_secret): will be written. Anonymous sign-in is", "ON" if release_db.get_auth(ref).get("external_anonymous_users_enabled") else "OFF (will be switched on)")
    if gaps:   # story #1191: a release does not go on while dev has a function secret that prod lacks (the VAPID keys were missing on prod for days)
        print(f"STOP: dev has function secrets that prod lacks and this script does not set: {gaps}. Set them on prod first (owner's yes), then run again.")
        if "--apply" in argv:
            sys.exit(f"Refused: function secrets missing on prod: {gaps}")
    functions_only = "--functions-only" in argv   # story #1340: deploy the functions and nothing else (no migration, secret, vault row or auth change)
    if functions_only:
        print("functions only: migrations, secrets, push vault pair and auth are skipped.")
    if "--apply" not in argv:
        print("Dry run. Nothing written. Add --apply (after the owner's yes) to run the plan.")
        return
    if not functions_only:   # story #1909: never make a new secret over one prod already has (the vault file is missing or lacks it)
        lost = [k for k in FRESH if k in have_secrets and not vault.get(k)]
        if lost:
            sys.exit(f"Refused: prod already has {lost} but the vault file {VAULT} does not. A new secret would replace a working one. Find the file first.")
    if plan["v1_gaps"] and not functions_only:
        sys.exit(f"Refused: prod is missing v1 migrations {plan['v1_gaps']}. Stop and ask the owner.")
    sql_dir = {f: os.path.join(ROOT, "supabase", "migrations", f) for f, _ in v2}
    for f in ([] if functions_only else plan["v2_missing"]):
        try:
            release_db.sql(ref, open(sql_dir[f]).read())
        except Exception as e:
            sys.exit(f"STOPPED at migration {f}: {e}")
        print("applied", f)
    for n in funcs:
        try:
            deploy(ref, n)
        except Exception as e:
            sys.exit(f"STOPPED: {e}")
        print("deployed", n)
    if functions_only:
        if not checks(url, gsvault.setting(env, "SUPABASE_GOSERVE_PROD_ANON_KEY", "02_databases.env")):
            sys.exit("Checks failed. Look at the prod project before going on.")
        print("done (functions only)")
        return
    ensure_fresh(vault)
    release_db._call("POST", ref, "/secrets", [{"name": k, "value": vault[k]} for k in FRESH])
    print("secrets set:", want)
    release_db.sql(ref, "delete from vault.secrets where name in ('push_notify_url', 'push_notify_secret', 'money_url', 'money_secret')")
    release_db.sql(ref, f"select vault.create_secret('{url}/functions/v1/push/notify', 'push_notify_url'), vault.create_secret('{vault['PUSH_NOTIFY_SECRET']}', 'push_notify_secret'), "
                        f"vault.create_secret('{url}/functions/v1/payments/tend', 'money_url'), vault.create_secret('{vault['MONEY_SECRET']}', 'money_secret')")   # what the database's own clock calls: alerts and money
    print("push and money vault pairs written")
    if not release_db.get_auth(ref).get("external_anonymous_users_enabled"):
        release_db.set_auth(ref)
        print("anonymous sign-in switched on")
    if not checks(url, gsvault.setting(env, "SUPABASE_GOSERVE_PROD_ANON_KEY", "02_databases.env")):
        sys.exit("Checks failed. Look at the prod project before going on.")
    print("done")


if __name__ == "__main__":
    main(sys.argv[1:])
