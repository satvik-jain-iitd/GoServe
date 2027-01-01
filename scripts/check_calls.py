#!/usr/bin/env python3
"""Every database function an app or a server function calls: is it in the files, with these arguments, and may the caller run it? (system design review, 24 Dec 2026)
23 functions the native app called stood in no file of ours; nothing said so. Needs a fresh local database with every file run on it.
Usage: check_calls.py [folder ...]   without a folder: app/src and supabase/functions of this repo. Give the native repo's folder to check it too."""
import os, re, subprocess, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DB = os.environ.get("GOSERVE_LOCAL_DB") or os.environ.get("GS_DB_URL") or "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
FROM = re.compile(r"""\.from\(\s*["'`]([a-z_]+)["'`]\s*\)([\s\S]{0,260}?)\.select\(\s*(?:["'`]([^"'`]*)["'`]|([A-Z_]+))""")
LIVE = re.compile(r"""table:\s*["']([a-z_]+)["']\s*,\s*filter:\s*`([a-z_]+)=""")
CALL = re.compile(r"""(?:\b(?:rpc|gsCall)\(\s*["'`]|rpc/)([a-z][a-z0-9_]{3,})["'`]?\s*(?:,\s*\{([^{}]*)\})?""")


def calls(folder):
    """{function: {(where, (argument names,))}} of every call in a folder; tests are left out."""
    out = {}
    for d, ds, fs in os.walk(folder):
        ds[:] = [x for x in ds if x not in ("node_modules", "dist", "build", ".git", "__tests__", "tests")]
        for f in fs:
            if not f.endswith((".ts", ".tsx", ".kt", ".java", ".swift")) or ".test." in f or f == "fixture.ts":
                continue
            s = open(os.path.join(d, f), errors="ignore").read()
            for m in CALL.finditer(s):
                body = re.match(r"[^;]{0,300}?body:\s*JSON\.stringify\(\s*\{([^{}]*)\}", s[m.end():], re.S) if m[0].startswith("rpc/") else None   # fetch(`.../rpc/name`, { body: JSON.stringify({ p_a: ... }) })
                args = tuple(sorted(set(re.findall(r"\b(p_[a-z0-9_]+)\s*(?=[:,}]|$)", m[2] or (body[1] if body else "")))))
                out.setdefault(m[1], set()).add((os.path.relpath(os.path.join(d, f), folder) + ":" + str(s[: m.start()].count("\n") + 1), args))
    return out


def columns_asked(folder):
    """{(table, column): where} of every read of a table and every live line in a folder. A list of columns that stands in a constant is looked up in the same file; what cannot be read here is left out."""
    out = {}
    for d, ds, fs in os.walk(folder):
        ds[:] = [x for x in ds if x not in ("node_modules", "dist", "build", ".git", "__tests__", "tests")]
        for f in fs:
            if not f.endswith((".ts", ".tsx")) or ".test." in f or f == "fixture.ts":
                continue
            s = open(os.path.join(d, f), errors="ignore").read()
            at = lambda m: os.path.relpath(os.path.join(d, f), folder) + ":" + str(s[: m.start()].count("\n") + 1)
            for m in FROM.finditer(s):
                if ".from(" in m[2]: continue
                cols = m[3]
                if m[4]:
                    c = re.search(rf"\b{m[4]}\s*=\s*[\"'`]([^\"'`]*)[\"'`]", s)
                    cols = c[1] if c else ""
                if "(" in cols or "$" in cols: continue   # a table inside a table, or put together while it runs
                for c in (x.strip().split(":")[-1].split("::")[0] for x in cols.split(",")):
                    if c and c != "*": out.setdefault((m[1], c), at(m))
            for m in LIVE.finditer(s):
                out.setdefault((m[1], m[2]), at(m))
    return out


def columns(db=DB):
    q = "select table_name || '|' || column_name from information_schema.columns where table_schema = 'public'"
    return {tuple(x.split("|")) for x in subprocess.run(["psql", db, "-XAtc", q], capture_output=True, text=True, check=True).stdout.split()}


def functions(db=DB):
    """{function: [(argument names, how many may be left out, may an app run it)]}"""
    q = "select proname, coalesce(array_to_string(proargnames[1:pronargs], ','), ''), pronargdefaults, has_function_privilege('authenticated', oid, 'execute') or has_function_privilege('anon', oid, 'execute') from pg_proc where pronamespace = 'public'::regnamespace"
    have = {}
    for line in subprocess.run(["psql", db, "-XAtc", q], capture_output=True, text=True, check=True).stdout.splitlines():
        n, a, d, p = line.split("|")
        have.setdefault(n, []).append((a.split(",") if a else [], int(d), p == "t"))
    return have


def wrong(found, have, app):
    out = []
    for n, uses in sorted(found.items()):
        if n not in have:
            out.append(f"{n}: in no file of ours ({sorted(uses)[0][0]})")
            continue
        for where, args in sorted(uses):
            if args and not any(set(args) <= set(a) and len(a) - d <= len(args) for a, d, _ in have[n]):
                out.append(f"{n}: called with {', '.join(args)} ({where}); the database has {have[n][0][0]}")
        if app and not any(p for _, _, p in have[n]):
            out.append(f"{n}: no app may run it ({sorted(uses)[0][0]})")
    return out


def main(argv):
    have, bad = functions(), []
    for folder in argv or [os.path.join(ROOT, "app", "src"), os.path.join(ROOT, "supabase", "functions")]:
        found = calls(folder)
        w = wrong(found, have, app="functions" not in os.path.basename(os.path.normpath(folder)))
        cols, real = columns_asked(folder), columns()
        w += [f"{t}.{c}: no such column ({where})" for (t, c), where in sorted(cols.items()) if (t, c) not in real]
        print(f"{folder}: {len(found)} functions called, {len(cols)} columns read, {len(w)} wrong")
        bad += w
    print("\n".join(bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
