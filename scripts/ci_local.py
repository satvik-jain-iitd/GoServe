#!/usr/bin/env python3
"""Issue #1975 (owner, 6 Dec 2026): "local green" means every job of ci.yml and backend.yml, run by its own command, not a hand-picked list.

Reads the `run:` steps of .github/workflows/ci.yml and backend.yml and runs each one's own text in its own folder, one after the other, then prints
one line per step with its exit code. Every step is named in STEPS below: run it here, or skip it with the reason. A step the workflows add or
rename and STEPS does not name stops the script before anything runs (scripts/test_ci_local.py fails on the same thing), so the list cannot drift.

Usage: python3 scripts/ci_local.py            run every step and print the table (exit 1 when a run step fails)
       python3 scripts/ci_local.py --list     print what would run or be skipped, run nothing
"""
import os, re, subprocess, sys, tempfile

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKFLOWS = (".github/workflows/ci.yml", ".github/workflows/backend.yml")
MAC = "cannot run on this machine"

# (workflow, job, step name) -> None to run the step's own text, or the reason it is skipped here.
STEPS = {
    ("ci.yml", "site", "Install dependencies"): None,
    ("ci.yml", "site", "Lint and type check"): None,
    ("ci.yml", "site", "Unit tests"): None,
    ("ci.yml", "site", "End-to-end tests"): None,
    ("ci.yml", "site", "Build"): None,
    ("ci.yml", "app", "Install dependencies"): None,
    ("ci.yml", "app", "Type check"): None,
    ("ci.yml", "app", "Unit tests"): None,
    ("ci.yml", "app", "The Bill with offers off (the dev deploy's switches)"): None,
    ("ci.yml", "app", "Screens (the render gate, once)"): None,   # off Linux screens.sh prints one line and exits 0 (#1975)
    ("ci.yml", "boards", "Install dependencies"): "the same npm ci as the app job",
    ("ci.yml", "boards", "Match each screen to its board"): None,
    ("ci.yml", "regression", "Install dependencies"): "the same npm ci as the app job",
    ("ci.yml", "regression", "Run the regression cases"): None,
    ("ci.yml", "browser", "Install dependencies"): "the same npm ci as the app job",
    ("ci.yml", "browser", "End-to-end tests (build included)"): None,   # every shard at once: --shard=1/1
    ("ci.yml", "guard", "Guard unit tests"): None,
    ("ci.yml", "guard", "n8n order workflow tests"): None,
    ("ci.yml", "guard", "Changed files"): None,
    ("ci.yml", "guard", "Screen change"): None,   # reads the open PR's description; skipped when the branch has no PR yet
    ("ci.yml", "guard", "Commit messages"): None,
    ("ci.yml", "db", "Start an empty database"): MAC + ": `supabase db start` needs Docker; the DB job runs in CI",
    ("ci.yml", "db", "Apply every migration in order, one transaction each, and list the ones that fail"): MAC + ": needs the CI database",
    ("ci.yml", "db", "Rows dev has by hand that some tests need (story"): MAC + ": needs the CI database",
    ("ci.yml", "db", "Install the database driver"): MAC + ": needs the CI database",
    ("ci.yml", "db", "Database tests (no real key; GS_DB_URL points at the local database)"): MAC + ": needs the CI database",
    ("ci.yml", "db", "Gate (a new failure, or a listed test that now passes, fails the job)"): MAC + ": needs the CI database",
    ("ci.yml", "db", "Summary (pass, fail, skip with reasons)"): "writes the GitHub step summary",
    ("ci.yml", "gate", "Every check passed"): "sums the other jobs; this table is that sum",
    ("backend.yml", "test", "Test every function and the contract"): None,
    ("backend.yml", "deploy", "The token is set"): "the deploy job runs on GitHub only, after a merge into dev",
    ("backend.yml", "deploy", "Deploy the functions"): "deploys to the dev project: GitHub only, after a merge into dev",
    ("backend.yml", "deploy", "Health answers"): "after the deploy, GitHub only",
    ("backend.yml", "deploy", "Migrations are applied on dev"): "after the deploy, GitHub only",
}


def git(*a):
    return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def pr():
    """The open PR of this branch: (number, title), or None."""
    r = subprocess.run(["gh", "pr", "view", "--json", "number,title", "-q", '"\\(.number)\\t\\(.title)"'], cwd=ROOT, capture_output=True, text=True)
    return tuple(r.stdout.strip().split("\t", 1)) if r.returncode == 0 and r.stdout.strip() else None


def expressions(p):
    head = git("rev-parse", "--abbrev-ref", "HEAD")
    return {
        "github.workspace": ROOT, "github.base_ref": "dev", "github.head_ref": head, "github.event_name": "pull_request",
        "github.event.pull_request.title": p[1] if p else git("log", "-1", "--format=%s"), "github.event.pull_request.number": p[0] if p else "",
        "github.token": "", "matrix.shard": "1", "strategy.job-total": "1",
    }


def fill(text, ex):
    def one(m):
        key = m.group(1).strip()
        if key not in ex:
            raise SystemExit(f"ci_local: unknown expression ${{{{ {key} }}}}; add it to expressions() in scripts/ci_local.py")
        return ex[key]
    return re.sub(r"\$\{\{\s*([^}]+?)\s*\}\}", one, text)


def steps():
    """Every run step of the two workflows: (workflow, job, name, folder, text, env, if)."""
    out = []
    for wf in WORKFLOWS:
        doc = yaml.safe_load(open(os.path.join(ROOT, wf)))
        for job_id, job in doc["jobs"].items():
            folder = ((job.get("defaults") or {}).get("run") or {}).get("working-directory", ".")
            for s in job.get("steps", []):
                if "run" in s:
                    out.append((os.path.basename(wf), job_id, s.get("name", ""), s.get("working-directory", folder), s["run"], s.get("env") or {}, str(s.get("if", ""))))
    return out


def check_names(found):
    keys = {(w, j, n) for w, j, n, *_ in found}
    new = sorted(keys - STEPS.keys())
    gone = sorted(STEPS.keys() - keys)
    return new, gone


def main():
    found = steps()
    new, gone = check_names(found)
    if new or gone:
        for k in new:
            print(f"ci_local: a workflow step is not named in STEPS (run it or skip it with a reason): {k}")
        for k in gone:
            print(f"ci_local: STEPS names a step the workflows no longer have: {k}")
        return 2
    p = pr()
    ex = expressions(p)
    listing = "--list" in sys.argv[1:]
    rows, failed, seen = [], False, set()
    tmp = tempfile.mkdtemp(prefix="ci-local-")
    for wf, job, name, folder, text, env, cond in found:
        skip = STEPS[(wf, job, name)]
        where = fill(folder, ex)
        if skip is None and "PR_NUMBER" in env and not p:
            skip = "this branch has no PR yet; it reads the PR description"
        if skip is None and (where, text) in seen:
            skip = "the same command already ran above"
        if skip is not None:
            rows.append((f"{wf}/{job}", name, "skip", skip))
            continue
        seen.add((where, text))
        if listing:
            rows.append((f"{wf}/{job}", name, "run", f"in {os.path.relpath(where if os.path.isabs(where) else os.path.join(ROOT, where), ROOT)}"))
            continue
        run_env = dict(os.environ, RUNNER_TEMP=tmp, GITHUB_STEP_SUMMARY=os.path.join(tmp, "summary.md"), CI="", **{k: fill(str(v), ex) for k, v in env.items()})
        if "GH_TOKEN" in env:
            run_env["GH_TOKEN"] = os.environ.get("GH_TOKEN", "")
        cwd = where if os.path.isabs(where) else os.path.join(ROOT, where)
        print(f"\n=== {wf}/{job}: {name}", flush=True)
        code = subprocess.run(["bash", "-e", "-o", "pipefail", "-c", fill(text, ex)], cwd=cwd, env=run_env).returncode
        failed |= code != 0
        rows.append((f"{wf}/{job}", name, f"exit {code}", ""))
    print("\n| job | step | result | note |\n|---|---|---|---|")
    for r in rows:
        print("| " + " | ".join(r) + " |")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
