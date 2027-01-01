#!/usr/bin/env python3
"""The report of the full test suite, for the owner: one page that a person who does not program can read (24 Dec 2026).
  python3 scripts/suite_report.py <folder>      reads what scripts/suite.sh left there, writes report.html, summary.md and result.json; ends with 1 when the answer is "Do not release"
It answers eight questions with Yes, No or Not checked. Yes is only said when every test under the question ran and passed: a part that did not run, a test that was skipped without being on the
known list, or fewer tests than last time is Not checked, never Yes. A test that belongs under no question is shown under "Everything else" and counts as well."""
import base64, datetime, html, json, os, re, subprocess, sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUESTIONS = [
    ("order", "Can a customer order and pay?"), ("kitchen", "Does the kitchen hear it and send it out?"), ("rider", "Does the rider get it and bring it?"), ("money", "Does the money add up?"),
    ("safe", "Can nobody see or do what he must not?"), ("bad", "Does it survive a bad day?"), ("look", "Does it look like the design?"), ("android", "Does the Android app work?"), ("rest", "Everything else"),
]
# The first line that fits the file (or, for the four-app tests, the sentence) decides. Order matters.
PLACES = [
    ("look", r"locked/|screens|board|contrast|night|inset|colour|ink\b|-ink|\blook|theme|tabbar|sentence|copy-audit|tokens|capsule|sheet-fit|scroll|icon|\bui\b|codeBoxes|overlap|spacing|font|header|stacked|strip|motion|-row|chip|card"),
    ("android", r"ops/android|testDebugUnitTest|in\.goserve|webview|shell|twa"),
    ("bad", r"crowd|hard-days|offline|retry|order_ends|fault|network|down\b|hang|stuck|watch|health|run_and_watch|reread|wake|back-|sw\b|push-sw|errorLines|runlog|appStatus|trace|double|race|tidy|release|level|schema"),
    ("safe", r"safe_doors|guard|rls|permission|access|staff|login|signin|sign-in|otp|auth|session|headers|page-rules|secret|people|account|privacy|owner|policy|remove|cors|validation|_shared/server|roles|redirects|retired|assetlinks|console|perms|who_may|admin_only|rate_limit|captcha"),
    ("money", r"money|cash|refund|payment|razorpay|pay\b|pay-|bill|quote|fee|coupon|gst|tax|price|swap|incentive|gift|early|upi|due|paise|price|offer"),
    ("rider", r"rider|dispatch|navigate|trip|arriv|track|handover|hand_over|delivery-?code|eta\b|trail|past_?days|pickup|door"),
    ("kitchen", r"kitchen|cook|ticket|menu-|menu_|dish|busy|sold|prep|notice|push|alert|ring|fcm|webpush|vapid|hours|clock|decline|ops\b|open|close|prep|cooking|veg"),
    ("order", r"order|customer|bag|cart|menu|address|place|pin|map|locat|geocode|serviceab|search|welcome|intro|rating|you\b|app\b|app-|city|area|asked|browse|draft|geo|home|profile|recent|resume|start|founder|one-way|join|signals|contract|help|/me/|phone|support|bar|onboard|name|photo|filter|again|help|favou|share|install|coming|tracker|\bstep|confirm|cancel"),
]
NOT_HERE = ["A real phone in a hand (Xiaomi, Realme, Samsung: alerts with the app closed)", "Real messages through Google and the browsers", "Real money through Razorpay and the UPI apps",
            "Real code messages (SMS)", "The live server itself", "The native Android and iPhone apps: they have their own tests"]


def place_of(name: str) -> str:
    return next((q for q, p in PLACES if re.search(p, name, re.I)), "rest")


def words(s: str) -> str:
    """A test's own name is nearly always a sentence. Story numbers and brackets help nobody here."""
    s = re.sub(r"\s*\((?:story|issue|#|S-|CR-)[^)]*\)", "", s, flags=re.I).replace("_", " ").strip()
    s = re.sub(r"^(?:test|S\d+|AC\d+|C\d+|M\.\d+)\s+", "", s, flags=re.I)
    return s[:1].upper() + s[1:]


def read(folder: Path) -> list[dict]:
    """Every test as {part, file, name, how: passed|failed|skipped|second, why}."""
    out: list[dict] = []
    add = lambda part, file, name, how, why="": out.append({"part": part, "file": file, "name": name, "how": how, "why": why.strip()[:400]})
    for f, group in ((folder / "unit.vitest.json", "App logic"), (folder / "calls.vitest.json", "Calls to the real server")):
        if not f.exists(): continue
        for t in json.loads(f.read_text())["testResults"]:
            file = t["name"].split("/app/")[-1]
            for a in t["assertionResults"]:
                add(group, file, a.get("fullName") or a["title"], {"passed": "passed", "failed": "failed"}.get(a["status"], "skipped"), " ".join(a.get("failureMessages") or []))
            if t["status"] == "failed" and not t["assertionResults"]:
                add(group, file, f"{file} could not start", "failed", t.get("message") or "")
    for part, pattern in (("Server functions", "functions.junit.xml"), ("Android app", "shell/*.xml")):
        for x in sorted(folder.glob(pattern)):
            for c in ET.parse(x).getroot().iter("testcase"):
                bad = c.find("failure") if c.find("failure") is not None else c.find("error")
                add(part, c.get("classname") or "", c.get("name") or "", "failed" if bad is not None else "skipped" if c.find("skipped") is not None else "passed", (bad.get("message") or bad.text or "") if bad is not None else "")
    f = folder / "db-tests.log"
    if f.exists():
        text = f.read_text(errors="replace")
        for m in re.finditer(r"^(test_\w+) \(([\w.]+)\)(?:\n.*?)?? \.\.\. (?:.*?\n)??(ok|FAIL|ERROR|skipped '[^']*'|skipped \"[^\"]*\")$", text, re.M | re.S):
            how = {"ok": "passed", "FAIL": "failed", "ERROR": "failed"}.get(m[3], "skipped")
            add("Database rules", m[2].split(".")[0], m[1], how, m[3] if how == "skipped" else "")
        ran = re.search(r"^Ran (\d+) tests? in", text, re.M)
        if not ran:
            add("Database rules", "db-tests.log", "The database tests did not come to their end", "failed")
        for m in re.finditer(r"^(?:ERROR|FAIL): (setUpClass|\w+) \(([\w.]+)\)\n-+\n(.*?)(?=\n={20}|\n-{20,}\nRan)", text, re.M | re.S):
            hit = next((t for t in out if t["part"] == "Database rules" and t["name"] == m[1] and t["file"] == m[2].split(".")[0]), None)
            if hit:
                hit["why"] = m[3].strip().split("\n")[-1][:400]
            else:
                add("Database rules", m[2].split(".")[0], f"{m[2]} could not start", "failed", m[3].strip().split("\n")[-1])
    for x in sorted(folder.glob("*.playwright.json")):
        part = {"city": "Four apps at once", "locked": "The locked design", "offers-off": "Screens and taps"}.get(x.name.split(".")[0], "Screens and taps")
        try:
            data = json.loads(x.read_text())
        except ValueError:
            add(part, x.name, f"{part}: the run broke off", "failed"); continue

        def walk(s, file):
            for spec in s.get("specs", []):
                for t in spec["tests"]:
                    if t["status"] == "expected" and t.get("expectedStatus") == "skipped":
                        how = "skipped"
                    else:
                        how = {"expected": "passed", "flaky": "second", "unexpected": "failed"}.get(t["status"], "skipped")
                    err = next((r["error"].get("message", "") for r in t.get("results", []) if r.get("error")), "")
                    add(part, file, spec["title"], how, re.sub(r"\x1b\[[0-9;]*m", "", err))
            for y in s.get("suites", []):
                walk(y, y.get("file") or file)
        for s in data.get("suites", []):
            walk(s, ("locked/" if part == "The locked design" else "") + (s.get("file") or ""))
        for e in data.get("errors", []):
            add(part, x.name, f"{part}: a file could not start", "failed", re.sub(r"\x1b\[[0-9;]*m", "", e.get("message", "")))
    f = folder / "crowd.json"
    if f.exists():
        for c in json.loads(f.read_text())["checks"]:
            add("The dinner rush", "crowd", c["what"], "passed" if c["ok"] else "failed", c.get("more") or "")
    return out


def steps(folder: Path) -> list[dict]:
    return [json.loads(l) for f in sorted(folder.glob("steps.*.jsonl")) for l in f.read_text().splitlines() if l.strip()]


def judge(tests: list[dict], ran: list[dict], floor: dict) -> dict:
    parts: dict[str, dict] = {}
    for t in tests:
        p = parts.setdefault(t["part"], {"passed": 0, "failed": 0, "skipped": 0, "second": 0}); p[t["how"]] += 1
    missing = []   # why a part cannot be a yes
    for part, least in floor.items():
        have = sum(parts.get(part, {}).get(k, 0) for k in ("passed", "failed", "second"))
        if have == 0: missing.append((part, "did not run"))
        elif have < least: missing.append((part, f"only {have} of at least {least} tests ran"))
    questions = []
    for key, text in QUESTIONS:
        mine = [t for t in tests if place_of(f"{t['file']} {t['name']}" if t["part"] == "Four apps at once" else {"Android app": "in.goserve "}.get(t["part"], "") + t["file"]) == key]
        bad = [t for t in mine if t["how"] == "failed"]; ok = sum(t["how"] in ("passed", "second") for t in mine)
        gaps = [m for m in missing if any(t["part"] == m[0] for t in mine) or (m[0] == "Android app" and key == "android") or (m[0] == "The locked design" and key == "look") or (m[0] in ("Four apps at once", "Screens and taps", "Database rules", "Calls to the real server") and key in ("order", "kitchen", "rider", "money", "safe", "bad")) or (m[0] == "The dinner rush" and key == "bad")]
        questions.append({"key": key, "text": text, "answer": "No" if bad else "Not checked" if gaps or not ok else "Yes", "ok": ok, "bad": len(bad), "gaps": [f"{a}: {b}" for a, b in dict.fromkeys(gaps)]})
    broken = [s for s in ran if s["code"] not in (0,)]
    ready = all(q["answer"] == "Yes" for q in questions) and not [s for s in broken if s["step"] not in ("rules",)] and not missing
    return {"ready": ready, "questions": questions, "parts": parts, "missing": [f"{a}: {b}" for a, b in missing], "broken": [f"{s['part']}: {s['step']}" + (" was not run here" if s["code"] == 99 else " ended with an error") for s in broken if s["code"]],
            "failed": [t for t in tests if t["how"] == "failed"], "second": [t for t in tests if t["how"] == "second"], "skipped": sum(t["how"] == "skipped" for t in tests)}


def git(*a: str) -> str:
    try: return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    except Exception: return ""


CSS = """*{box-sizing:border-box;margin:0}body{font:17px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#263528;background:#fff;padding:0 20px 60px;max-width:760px;margin:auto}
h1{font-size:34px;line-height:1.15;margin:36px 0 8px;text-wrap:balance}h2{font-size:21px;margin:40px 0 10px}p{margin:0 0 10px}.no h1{color:#A8401F}.yes h1{color:#45654E}small,.m{color:#46524A;font-size:15px}
table{width:100%;border-collapse:collapse}td{padding:12px 0;border-top:1px solid #E1E6DD;vertical-align:top}td:last-child{text-align:right;white-space:nowrap;padding-left:14px}.a{font-weight:700}.Yes{color:#45654E}.No{color:#A8401F}.Not{color:#7A5A00}
li{margin:0 0 12px}ul,ol{padding-left:22px}details{margin:12px 0}summary{cursor:pointer;font-weight:600;padding:6px 0}code{font-size:13px;overflow-wrap:anywhere;color:#46524A}.p{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:8px 0 22px}.p img{width:100%;border:1px solid #E1E6DD;border-radius:10px;display:block}.p figcaption{font-size:13px;color:#46524A;margin-top:4px}@media(max-width:560px){.p{grid-template-columns:repeat(2,1fr)}}"""


def page(j: dict, folder: Path, about: dict, ran: list[dict]) -> str:
    e = html.escape
    li = lambda t: f"<li>{e(words(t['name']))}<br><small>{e(t['part'])}. {e(t['file'])}</small>" + (f"<br><code>{e(t['why'][:220])}</code>" if t["why"] else "") + "</li>"
    h = [f"<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>GoServe test report</title><style>{CSS}</style><body class={'yes' if j['ready'] else 'no'}>"]
    n = sum(p["passed"] + p["second"] for p in j["parts"].values())
    h.append(f"<h1>{'Ready to release' if j['ready'] else 'Do not release'}</h1><p class=m>{e(about['when'])}. Version {e(about['commit'])}, {e(about['branch'])}.{' ' + e(about['why']) if about['why'] else ''}</p>")
    h.append(f"<p>{n:,} tests passed, {len(j['failed'])} failed, {j['skipped']} were left out.</p>")
    if j["failed"]:
        h.append("<h2>What stands in the way</h2><ol>" + "".join(li(t) for t in j["failed"][:3]) + "</ol>" + (f"<p>And {len(j['failed']) - 3} more, below.</p>" if len(j["failed"]) > 3 else ""))
    if j["missing"] or j["broken"]:
        h.append("<h2>What did not run as it should</h2><ul>" + "".join(f"<li>{e(x)}</li>" for x in [*j["missing"], *j["broken"]]) + "</ul>")
    h.append("<h2>The questions</h2><table>" + "".join(f"<tr><td>{e(q['text'])}<br><small>{q['ok']:,} tests passed{', ' + str(q['bad']) + ' failed' if q['bad'] else ''}{'. ' + e('; '.join(q['gaps'])) if q['gaps'] else ''}</small></td><td class='a {q['answer'].split()[0]}'>{q['answer']}</td></tr>" for q in j["questions"]) + "</table>")
    f = folder / "crowd.json"
    if f.exists():
        c = json.loads(f.read_text()); k = c["calls"]; s = lambda ms: f"{ms / 1000:.1f} s"
        h.append(f"<h2>The dinner rush</h2><p>{c['rate']} orders and {c['lookers']} people only looking, each minute, for {c['minutes']} minutes" + (f", with {c['history']:,} old orders in the books" if c["history"] else "") + ".</p><table>"
                 + "".join(f"<tr><td>{a}</td><td>{s(k[b]['p50'])}, slowest {s(k[b]['max'])}</td></tr>" for a, b in (("See the menu", "menu"), ("See the bill", "quote"), ("Place an order", "place_order"), ("A cook's tap", "kitchen_step"), ("A rider's tap", "rider_step")) if b in k)
                 + f"<tr><td>A change reaches an open phone</td><td>{s(c['seen']['p50'])}, slowest {s(c['seen']['max'])}</td></tr><tr><td>An alert leaves the server</td><td>{float(c['alerts_s']['p50']):.1f} s, slowest {float(c['alerts_s']['max']):.1f} s</td></tr></table><p class=m>Measured on one small test machine that plays the crowd as well. The live server is another machine: compare these numbers only with the last report.</p>")
    pics = sorted((folder / "pictures").glob("*.jpg"))
    if pics:
        h.append("<h2>One order on four phones</h2>"); last = None
        for x in pics:
            _, step, app = x.stem.split("--")
            if step != last: h.append(("</div>" if last else "") + f"<p>{e(step.replace('-', ' '))}</p><div class=p>"); last = step
            h.append(f"<figure><img alt='{e(app)}' src='data:image/jpeg;base64,{base64.b64encode(x.read_bytes()).decode()}'><figcaption>{e(app)}</figcaption></figure>")
        h.append("</div>")
    if len(j["failed"]) > 3:
        h.append(f"<h2>All that failed</h2>")
        for part in dict.fromkeys(t["part"] for t in j["failed"]):
            mine = [t for t in j["failed"] if t["part"] == part]; h.append(f"<details><summary>{e(part)}: {len(mine)}</summary><ul>{''.join(li(t) for t in mine)}</ul></details>")
    if j["second"]: h.append("<h2>Passed only at the second try</h2><ul>" + "".join(li(t) for t in j["second"]) + "</ul>")
    h.append("<h2>Not checked by this button</h2><ul>" + "".join(f"<li>{e(x)}</li>" for x in NOT_HERE) + "</ul>")
    h.append("<h2>For the developer</h2><table>" + "".join(f"<tr><td>{e(p)}<br><small>{v['passed'] + v['second']:,} passed, {v['failed']} failed, {v['skipped']} left out</small></td><td></td></tr>" for p, v in j["parts"].items())
             + "".join(f"<tr><td><small>{e(s['part'])}: {e(s['step'])}</small></td><td><small>{s['sec'] // 60} min {s['sec'] % 60} s</small></td></tr>" for s in ran) + "</table>")
    return "".join(h)


def main(folder: Path) -> int:
    floor = json.loads((ROOT / "scripts/suite_floor.json").read_text())
    tests, ran = read(folder), steps(folder)
    j = judge(tests, ran, floor)
    about = {"when": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).strftime("%-d %B %Y, %-I:%M %p in India"), "commit": git("rev-parse", "--short", "HEAD") or "unknown", "branch": os.environ.get("GITHUB_REF_NAME") or git("rev-parse", "--abbrev-ref", "HEAD"), "why": os.environ.get("WHY", "").strip()}
    trees = {t: git("rev-parse", f"HEAD:{t}") for t in ("app", "supabase", "api")}
    (folder / "result.json").write_text(json.dumps({"ready": j["ready"], **about, "trees": trees, "questions": j["questions"], "parts": j["parts"], "missing": j["missing"], "broken": j["broken"], "failed": j["failed"]}, indent=1))
    (folder / "report.html").write_text(page(j, folder, about, ran))
    s = [f"# {'Ready to release' if j['ready'] else 'Do not release'}", "", "| Question | Answer | Passed | Failed |", "|---|---|---|---|"] + [f"| {q['text']} | **{q['answer']}** | {q['ok']} | {q['bad']} |" for q in j["questions"]]
    if j["missing"] or j["broken"]: s += ["", "**Did not run as it should:** " + "; ".join([*j["missing"], *j["broken"]])]
    if j["failed"]: s += ["", "**What failed**", ""] + [f"- {words(t['name'])} ({t['part']})" for t in j["failed"][:60]]
    (folder / "summary.md").write_text("\n".join(s) + "\n")
    print(s[0].lstrip("# ")); print("\n".join(f"  {q['answer']:12} {q['text']}" for q in j["questions"]))
    return 0 if j["ready"] else 1


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1])))
