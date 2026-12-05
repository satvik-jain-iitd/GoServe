"""Story #1963 (S10 of epic #1953): the launch guard for the fixed test code.

The otp function accepts one fixed code for any number while OTP_FIXED_CODE is set (story #665, a test double). That is a loan: anyone can sign in as
any number. It is repaid by a real SMS sender, then the secret is removed. This check reads prod and is red when the loan could meet a real customer:
- OTP_FIXED_CODE is set and the settings row live_customers is true (the owner's switch: real customers are on the app), or
- OTP_FIXED_CODE is set beside a real SMS sender (OTP_SMS_PROVIDER): the sender is there, so the fixed code must go.
It reads only the NAMES of the function secrets, never a value, and one settings row. A failed read is red, never quiet.
Run (nightly): SUPABASE_ACCESS_TOKEN=... python3 scripts/launch_guard.py
"""
import json
import os
import sys
import urllib.request

PROD_REF = "vpuumnslnionplrxmqlf"
API = "https://api.supabase.com/v1/projects"


def reasons(secret_names, live, email=False):
    out = []
    if "OTP_FIXED_CODE" in secret_names and live:
        out.append("OTP_FIXED_CODE is set on prod and live_customers is on: anyone can sign in as any number. Remove OTP_FIXED_CODE or turn live_customers off.")
    if "OTP_FIXED_CODE" in secret_names and "OTP_SMS_PROVIDER" in secret_names:
        out.append("OTP_FIXED_CODE is set on prod beside a real SMS sender (OTP_SMS_PROVIDER): the sender is live, so remove OTP_FIXED_CODE.")
    if "OTP_SMS_PROVIDER" in secret_names:   # the loan of epic 1953: remove this line when issue 1966 is built
        out.append("OTP_SMS_PROVIDER is set on prod but code guesses have no per-caller cap yet (#1966): one caller can spend 15 guesses on each of many numbers. Build #1966 first.")
    if email and live:   # the loan of epic 1953: remove this line when issue 1968 (a mail sender that proves the email) is built
        out.append("email_login_on and live_customers are on, but an email sign-up does not prove the email is the person's own (#1968): someone could set a password on another person's email. Turn email_login_on off or build #1968 first.")
    return out


def _get(url, token, body=None):
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), method="GET" if body is None else "POST",
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json", "User-Agent": "goserve-launch-guard"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def read_prod():
    token = os.environ["SUPABASE_ACCESS_TOKEN"]
    names = {s["name"] for s in _get(f"{API}/{PROD_REF}/secrets", token)}
    rows = _get(f"{API}/{PROD_REF}/database/query", token, {"query": "select name, value from settings where name in ('live_customers', 'email_login_on')", "read_only": True})
    on = {r.get("name") for r in rows if r.get("value") is True}
    return names, "live_customers" in on, "email_login_on" in on


def main(read=read_prod, say=print):
    try:
        names, live, email = read()
    except Exception as e:   # a failed read is red: a guard that cannot see must not say all is well
        say(f"launch guard: could not read prod ({type(e).__name__}); red until it can")
        return 1
    found = reasons(names, live, email)
    for r in found:
        say(f"launch guard: {r}")
    if not found:
        say(f"launch guard OK: fixed code {'set' if 'OTP_FIXED_CODE' in names else 'not set'}, live_customers {'on' if live else 'off'}, email way {'on' if email else 'off'}")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
