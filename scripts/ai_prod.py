#!/usr/bin/env python3
"""ai_prod.py <project ref> <batch> [--apply] [--from <file of the batch>]: one named batch of the AI database files to one server. A dry run unless --apply.
One request a file, so each file is its own transaction. Stops at the first error. It takes a batch name only, never a file."""
import glob, hashlib, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BATCHES = {"B1": "F1 F2 F3 F4 F5", "B2": "1 2 3 4 5 6", "B3": "7 8 9 10 11 12", "B4": "A2 A1 A3 A4 A5 A6", "B5": "web"}   # the order of scripts/ai_sql.sh


def files(batch):
    found = []
    for d in BATCHES[batch].split():
        pattern = "supabase/ai/*.sql" if d == "web" else f"docs/ai-plan/sql/{d}/*.sql"
        found += sorted(os.path.relpath(f, ROOT) for f in glob.glob(os.path.join(ROOT, pattern)))
    return [f for f in found if "_prove_" not in f and "/A5/003_" not in f and "/F6/" not in f]


def run(batch, apply, send, say=print, start=None):
    todo = files(batch)
    if start:
        todo = todo[todo.index(start):]   # a file outside the batch is refused
    for f in todo:
        with open(os.path.join(ROOT, f), "rb") as h:
            raw = h.read()
        say(f"{hashlib.sha256(raw).hexdigest()}  {f}")
        if apply:
            send(raw.decode())


if __name__ == "__main__":
    import release_db
    ref, batch = sys.argv[1], sys.argv[2]
    apply = "--apply" in sys.argv[3:]
    if apply:
        print("APPLY to", release_db.project_name(ref))
    start = sys.argv[sys.argv.index("--from") + 1] if "--from" in sys.argv else None
    run(batch, apply, lambda q: release_db.sql(ref, q), start=start)
    print("applied" if apply else "dry run, nothing sent")
