#!/usr/bin/env python3
"""Before a page goes out: does its server have what the page needs? (system design review, 24 Dec 2026)
The page's need stands in app/server-level.txt, the server's answer is server_level_v1(). A page newer than its server would ask for functions that are not there, for every customer at once.
Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (public keys of the build). Exit 1: do not publish. Usage: server_level.py"""
import json, os, sys, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))


def needs():
    with open(os.path.join(HERE, "..", "app", "server-level.txt")) as f:
        return int(f.read().split()[0])


def has(url, key, open_=urllib.request.urlopen):
    req = urllib.request.Request(f"{url.rstrip('/')}/rest/v1/rpc/server_level_v1", method="POST", data=b"{}", headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "goserve-release"})
    try:
        return int(json.loads(open_(req, timeout=20).read()))
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return 0   # a server from before 24 Dec 2026
        raise


def main(env=os.environ, has_=has, say=print):
    url, key = env.get("VITE_SUPABASE_URL", ""), env.get("VITE_SUPABASE_ANON_KEY", "")
    if not url or not key:
        say("STOP: the server's address or key is not set, so nobody can say if this page fits it.")
        return 1
    want = needs()
    try:
        have = has_(url, key)
    except Exception as e:
        say(f"STOP: the server did not answer ({type(e).__name__}). Publishing waits.")
        return 1
    if have < want:
        say(f"STOP: this page needs server level {want}, the server has {have}. Run the database files first (scripts/prod_backend_v2.py), then the functions, then this again.")
        return 1
    say(f"The server has level {have}, this page needs {want}. Go.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
