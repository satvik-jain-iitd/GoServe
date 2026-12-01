"""The GoServe vault reader (owner, 29 Oct 2026). Every GoServe key lives in ~/Desktop/Secrets/goserve/goserve.env; the older shared files
(02_databases.env, 04_integrations.env, ...) no longer hold GoServe keys (the owner removed the copies on 29 Oct 2026; the backup is goserve/backup-2026-10-29/).
They keep the account-level keys (SUPABASE_ACCESS_TOKEN, UPTIMEROBOT_API_KEY). Look in goserve.env first, then in the old file, so a key of either kind is found.
Nothing here prints a value."""
import os, re


def _root():
    return os.path.join(os.path.expanduser("~"), "Desktop", "Secrets")


def read(old_file):
    """The text of goserve.env followed by the old file, so a regex over the text finds the goserve value first."""
    text = ""
    for p in (os.path.join(_root(), "project_credentials", "goserve", "goserve.env"), os.path.join(_root(), "goserve", "goserve.env"), os.path.join(_root(), old_file)):   # story #1909: the vault moved to project_credentials/goserve; the old folder stays a fallback
        try:
            with open(p, encoding="utf-8") as f:
                text += f.read().rstrip("\n") + "\n"
        except OSError:
            pass
    return text


def get(key, old_file):
    m = re.search(r"^" + re.escape(key) + r"=(\S+)", read(old_file), re.M)
    return m.group(1) if m else None


def setting(env, key, old_file):
    """One key for a script: the environment wins (an override or a test), else the vault. A key that is nowhere is a KeyError that names it."""
    value = env.get(key) or get(key, old_file)
    if not value:
        raise KeyError(f"{key} is in neither the environment nor ~/Desktop/Secrets/goserve/goserve.env")
    return value
