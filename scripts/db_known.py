#!/usr/bin/env python3
"""Story #1863: the DB job's gate. Reads the `unittest -v` log and scripts/db_known_failures.txt.
Fails on a failure that is not listed, on a listed test that now passes, is skipped or did not run (so the list only shrinks),
and when the run ran fewer than FLOOR tests or did not run at all.
Story 2052: every test the runner ran must have one result that can be read, and the results, the summaries (`FAIL: name (id)`, `ERROR: name (id)`)
and the runner's own last line (`OK (...)`, `FAILED (...)`) must tell one story. A test that passes against expectation fails the gate.
A log that is cut off, that does not agree, or that has a shape this file does not know, fails: nothing is guessed.
Usage: db_known.py <log>   exit 0 = fine, 1 = problems named. Stdlib only."""
import os, re, sys

KINDS = {"stale", "needs-fixture", "suspected-bug"}
START = re.compile(r"^(\w+) \(([\w.]+)\)(?: \.\.\. (.*))?$")   # the line a test starts on
PART = re.compile(r"^  \w+ \([\w.]+\) \(.*\) \.\.\. (FAIL|ERROR)$")   # one failed part of a test (subTest)
WORD = re.compile(r"(ok|FAIL|ERROR|expected failure|unexpected success)|(skipped) .*")
RULE = re.compile(r"^(={70}|-{70})$")
WHOLE = {"setUpClass", "tearDownClass", "setUpModule", "tearDownModule"}   # the runner prints these and does not count them
RAN = re.compile(r"^Ran (\d+) tests? in ", re.M)
HEAD = re.compile(r"^(FAIL|ERROR): (.*)$", re.M)   # the summary of one failure; a failed part has more words after the id
HEAD_ID = re.compile(r"\(([\w.]+)\)(.*)$")
ITEM = re.compile(r"(failures|errors|skipped|expected failures|unexpected successes)=(\d+)")
BAD = ("failures", "errors", "unexpected successes")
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


def results(text):
    """[(test id, result or None, counted)] in the order of the log. None: no result can be read for it.
    A result stands after ` ... ` on the test's own line. A test that prints, or warns, has it alone on the last line of what it printed.
    A test with a first line of words has its name on one line and those words, then ` ... `, on the next."""
    out, lines, i = [], text.splitlines(), 0
    while i < len(lines):
        m = START.match(lines[i])
        i += 1
        if not m:
            continue
        rest, block = m.group(3), []
        while i < len(lines) and not START.match(lines[i]) and not RULE.match(lines[i]):
            block.append(lines[i])
            i += 1
        if rest is None and block and " ... " in block[0]:
            rest = block.pop(0).split(" ... ", 1)[1]
        said = [b for b in block if b.strip()]
        parts = [PART.match(b) for b in said]
        word = WORD.fullmatch(rest or "")
        if word:
            result = word.group(1) or word.group(2)
        elif rest == "" and said and all(parts):
            result = "ERROR" if any(p.group(1) == "ERROR" for p in parts) else "FAIL"
        elif rest is not None and said and WORD.fullmatch(said[-1]):
            result = said[-1]
        else:
            result = None
        out.append((m.group(2), result, m.group(1) not in WHOLE))
    return out


def last_line(tail):
    """{count name: number} from the runner's last line, or the text of the problem."""
    said = [x for x in tail.splitlines() if x.strip()]
    if not said:
        return "no last line 'OK' or 'FAILED (...)': the log is cut off"
    m = re.fullmatch(r"(OK|FAILED)(?: \((.+)\))?", said[0])   # the first line after 'Ran': what the tests print comes later through the pipe
    items = [ITEM.fullmatch(x) for x in m.group(2).split(", ")] if m and m.group(2) else []
    counts = {x.group(1): int(x.group(2)) for x in items if x}
    bad = any(counts.get(k) for k in BAD)
    if not m or not all(items) or len(counts) != len(items) or 0 in counts.values() or bad != (m.group(1) == "FAILED"):
        return f"cannot read the last line: {said[0]}"
    return counts


def check(log, known, floor=FLOOR):
    runs = list(RAN.finditer(log))
    if not runs:
        return ["no 'Ran N tests' line: the tests did not run"]
    if len(runs) > 1:
        return [f"{len(runs)} 'Ran N tests' lines: one run is read, not two"]
    ran = runs[0]
    if int(ran.group(1)) < floor:
        return [f"only {ran.group(1)} tests ran, the floor is {floor}"]
    counts = last_line(log[log.index("\n", ran.end()):])
    if isinstance(counts, str):
        return [counts]
    found = results(log[:ran.start()])
    ids = [t for t, _, _ in found]
    seen = {t: r for t, r, _ in found if r}
    problems = [f"no result can be read for: {t}" for t, r, _ in found if not r]
    problems += [f"named twice in the results: {t}" for t in sorted(set(ids)) if ids.count(t) > 1]
    counted = sum(1 for _, _, c in found if c)
    if counted != int(ran.group(1)):
        problems.append(f"the runner ran {ran.group(1)} tests, the log has {counted} results: the log is not whole")
    named, plain = {"FAIL": 0, "ERROR": 0}, {}
    for kind, rest in HEAD.findall(log):
        test = HEAD_ID.search(rest)
        if not test:
            return [f"cannot read this failure line: {kind}: {rest}"]
        named[kind] += 1
        if not test.group(2):
            plain[test.group(1), kind] = plain.get((test.group(1), kind), 0) + 1
        if seen.get(test.group(1), kind) not in ("FAIL", "ERROR"):
            problems.append(f"the summary says {kind}, the result says {seen.pop(test.group(1))}: {test.group(1)}")   # two stories: it is neither a pass nor a known failure
        elif test.group(1) not in seen and test.group(1) not in ids:
            seen[test.group(1)] = kind   # a failure the runner names only in its summary
    summed = {HEAD_ID.search(rest).group(1) for _, rest in HEAD.findall(log)}
    if (counts.get("failures", 0), counts.get("errors", 0)) != (named["FAIL"], named["ERROR"]):
        problems.append(f"the runner says {counts.get('failures', 0)} failures and {counts.get('errors', 0)} errors, the log names {named['FAIL']} and {named['ERROR']}: a failure is hidden")
    for key, word in (("skipped", "skipped"), ("expected failures", "expected failure"), ("unexpected successes", "unexpected success")):
        has = sum(1 for _, r, _ in found if r == word)
        if counts.get(key, 0) != has:
            problems.append(f"the runner says {counts.get(key, 0)} {key}, the log has {has}")
    problems += [f"named twice in the failure summaries: {t}" for (t, _), n in sorted(plain.items()) if n > 1]
    problems += [f"failed, with no failure summary: {t}" for t, r in sorted(seen.items()) if r in ("FAIL", "ERROR") and t not in summed]
    problems += [f"unexpected success: {t}" for t, r in sorted(seen.items()) if r == "unexpected success"]
    problems += [f"new failure: {t}" for t, r in sorted(seen.items()) if r in ("FAIL", "ERROR") and t not in known]
    problems += [f"passes now, remove its line: {t}" for t in sorted(known) if seen.get(t) in ("ok", "unexpected success")]
    problems += [f"did not run (renamed or deleted), remove its line: {t}" for t in sorted(known) if t not in seen and t not in ids]
    problems += [f"skipped, remove its line: {t}" for t in sorted(known) if seen.get(t) == "skipped"]
    return problems


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    problems = check(open(sys.argv[1]).read(), parse_list(open(os.path.join(here, "db_known_failures.txt")).read()))
    print("\n".join(problems) or "DB gate: no new failure, the known list is current")
    sys.exit(1 if problems else 0)
