#!/usr/bin/env python3
"""Story #1863: the DB job's gate. Reads the `unittest -v` log and scripts/db_known_failures.txt.
Fails on a failure that is not listed, on a listed test that now passes, is skipped or did not run (so the list only shrinks),
and when the run ran fewer than FLOOR tests or did not run at all.
Story 2052: a test that prints while it runs has its result on a later line, so the summary lines (`FAIL: name (id)`, `ERROR: name (id)`) are read too,
and what the log names must agree with the runner's own last line (`OK`, or `FAILED (failures=N, errors=M)`). A log that is cut off, or that does not agree, fails.
Usage: db_known.py <log>   exit 0 = fine, 1 = problems named. Stdlib only."""
import os, re, sys

KINDS = {"stale", "needs-fixture", "suspected-bug"}
LINE = re.compile(r"\(([\w.]+)\) \.\.\. (ok|FAIL|ERROR|skipped)\b", re.M)
RAN = re.compile(r"^Ran (\d+) tests? in ", re.M)
HEAD = re.compile(r"^(FAIL|ERROR): (.*)$", re.M)   # the summary of one failure; a subtest has more words after the id
HEAD_ID = re.compile(r"\(([\w.]+)\)")
LAST = re.compile(r"^(OK|FAILED)(?: \((.*)\))?[ \t]*$", re.M)
FLOOR = 1000   # QA, 1 Dec: a crash at import or a database that is down must not pass with a handful of tests (1058 ran on 1 Dec)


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


def check(log, known, floor=FLOOR):
    runs = list(RAN.finditer(log))
    if not runs:
        return ["no 'Ran N tests' line: the tests did not run"]
    if len(runs) > 1:
        return [f"{len(runs)} 'Ran N tests' lines: one run is read, not two"]
    ran = runs[0]
    if int(ran.group(1)) < floor:
        return [f"only {ran.group(1)} tests ran, the floor is {floor}"]
    seen = {m.group(1): m.group(2) for m in LINE.finditer(log)}
    named = {"FAIL": 0, "ERROR": 0}
    for kind, rest in HEAD.findall(log):
        test = HEAD_ID.search(rest)
        if not test:
            return [f"cannot read this failure line: {kind}: {rest}"]
        named[kind] += 1
        seen[test.group(1)] = kind   # said on its own line too, or only here: one failure
    last = LAST.search(log, ran.end())
    if not last:
        return ["no last line 'OK' or 'FAILED (...)': the log is cut off"]
    counts = dict(re.findall(r"([a-z]+(?: [a-z]+)*)=(\d+)", last.group(2) or ""))
    if last.group(1) == "FAILED" and not counts:
        return [f"cannot read the last line: {last.group(0).strip()}"]
    said = (int(counts.get("failures", 0)), int(counts.get("errors", 0))) if last.group(1) == "FAILED" else (0, 0)
    problems = [] if said == (named["FAIL"], named["ERROR"]) else [f"the runner says {said[0]} failures and {said[1]} errors, the log names {named['FAIL']} and {named['ERROR']}: a failure is hidden"]
    problems += [f"new failure: {t}" for t, r in sorted(seen.items()) if r in ("FAIL", "ERROR") and t not in known]
    problems += [f"passes now, remove its line: {t}" for t in sorted(known) if seen.get(t) == "ok"]
    problems += [f"did not run (renamed or deleted), remove its line: {t}" for t in sorted(known) if t not in seen]
    problems += [f"skipped, remove its line: {t}" for t in sorted(known) if seen.get(t) == "skipped"]
    return problems


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    problems = check(open(sys.argv[1]).read(), parse_list(open(os.path.join(here, "db_known_failures.txt")).read()))
    print("\n".join(problems) or "DB gate: no new failure, the known list is current")
    sys.exit(1 if problems else 0)
