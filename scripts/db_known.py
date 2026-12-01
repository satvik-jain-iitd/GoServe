#!/usr/bin/env python3
"""Story #1863: the DB job's gate. Reads the `unittest -v` log and scripts/db_known_failures.txt.
Fails on a failure that is not listed, and on a listed test that now passes (so the list only shrinks).
Usage: db_known.py <log>   exit 0 = fine, 1 = problems named. Stdlib only."""
import os, re, sys

KINDS = {"stale", "needs-fixture", "suspected-bug"}
LINE = re.compile(r"\(([\w.]+)\) \.\.\. (ok|FAIL|ERROR)\s*$", re.M)


def parse_list(text):
    """{test id: (issue, kind)}. A line is `<module.Class.test> | #<issue> | <kind>`; # starts a comment."""
    known = {}
    for raw in text.splitlines():
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        parts = [p.strip() for p in raw.split("|")]
        if len(parts) != 3 or not re.fullmatch(r"#\d+", parts[1]) or parts[2] not in KINDS:
            raise ValueError(f"bad line (want 'module.Class.test | #issue | {'/'.join(sorted(KINDS))}'): {raw}")
        known[parts[0]] = (parts[1], parts[2])
    return known


def check(log, known):
    seen = {m.group(1): m.group(2) for m in LINE.finditer(log)}
    problems = [f"new failure: {t}" for t, r in sorted(seen.items()) if r != "ok" and t not in known]
    problems += [f"passes now, remove its line: {t}" for t in sorted(known) if seen.get(t) == "ok"]
    return problems


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    problems = check(open(sys.argv[1]).read(), parse_list(open(os.path.join(here, "db_known_failures.txt")).read()))
    print("\n".join(problems) or "DB gate: no new failure, the known list is current")
    sys.exit(1 if problems else 0)
