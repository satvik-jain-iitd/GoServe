#!/usr/bin/env python3
"""What differs between a server and the files of this branch? Read-only. Usage: what_is_live.py <dev|prod> [--local postgresql://...]
The local side is a fresh database with every file of this branch run on it. Both sides answer schema_print_v1(): one mark for each table, function, rule, trigger, index, check and job.
Prints three lists: only here (a file that did not run there), only there (made by hand, or left over), different. No key or value is printed."""
import json, os, subprocess, sys

LOCAL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"


def compare(here, there):
    out = []
    for kind in sorted(set(here) | set(there)):
        a, b = here.get(kind) or {}, there.get(kind) or {}
        out += [(kind, "only here", n) for n in sorted(set(a) - set(b))] + [(kind, "only there", n) for n in sorted(set(b) - set(a))] + [(kind, "different", n) for n in sorted(set(a) & set(b)) if a[n] != b[n]]
    return out


def main(argv):
    import release_db, vault
    if not argv or argv[0] not in ("dev", "prod"):
        sys.exit("Say which server: dev or prod.")
    local = argv[argv.index("--local") + 1] if "--local" in argv else LOCAL
    here = json.loads(subprocess.run(["psql", local, "-XAtc", "select schema_print_v1()"], capture_output=True, text=True, check=True).stdout)
    ref = release_db.DEV_REF if argv[0] == "dev" else release_db.ref_from_url(vault.setting(os.environ, "SUPABASE_GOSERVE_PROD_URL", "02_databases.env"))
    try:
        there = release_db.sql(ref, "select schema_print_v1() as p")[0]["p"]
    except Exception as e:
        sys.exit(f"{argv[0]} has no schema_print_v1 yet, or did not answer ({type(e).__name__}).")
    rows = compare(here, there)
    for kind, how, n in rows:
        print(f"{how:<11} {kind:<10} {n}")
    print(f"{len(rows)} differences." if rows else "The same.")


if __name__ == "__main__":
    main(sys.argv[1:])
