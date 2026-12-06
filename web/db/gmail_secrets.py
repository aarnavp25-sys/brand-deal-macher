"""Set the settings for email outreach ("Connect Gmail" + sending from the brand's Gmail).

Usage, from the repo root, in YOUR OWN terminal (the client secret is typed hidden and never printed):
    python3 web/db/gmail_secrets.py            # web/.env.local and Vercel project "kindred" production
    python3 web/db/gmail_secrets.py --local    # only web/.env.local

Where the values are: console.cloud.google.com → the project of Kindred's Google sign-in → APIs & Services →
Credentials → OAuth 2.0 Client IDs → "Kindred Gmail" (type Web application) → Client ID and Client secret.

What it writes:
    GOOGLE_GMAIL_CLIENT_ID      the Web OAuth client for "Connect Gmail" (not secret; kept from .env.local or asked)
    GOOGLE_GMAIL_CLIENT_SECRET  typed by you (Sensitive on Vercel)
    GMAIL_TOKEN_KEY             random 32 bytes, encrypts brands' Google refresh tokens (kept if it exists: a new key
                                would make every stored token unreadable)
    OUTREACH_SECRET             random, signs the opt-out link in every email (kept if it exists: a new one would break
                                the opt-out links in emails already sent)
    CRON_SECRET                 random; Vercel Cron sends it to /api/outreach/cron (kept if it exists)
    SITE_URL                    the public address used in opt-out links
The live site needs a new deploy to pick up changed variables. Python 3 stdlib only.
"""
import base64, getpass, os, pathlib, re, secrets, subprocess, sys

ENV = pathlib.Path(__file__).resolve().parent.parent / ".env.local"
VERCEL = ["--project", "kindred", "--scope", "dragon-44d8"]
FIXED = {"SITE_URL": "https://kindred-eta-black.vercel.app"}
SENSITIVE = ("GOOGLE_GMAIL_CLIENT_SECRET", "GMAIL_TOKEN_KEY", "OUTREACH_SECRET", "CRON_SECRET")


def read_env():
    lines = ENV.read_text().splitlines() if ENV.exists() else []
    vals = {}
    for line in lines:
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            vals[k.strip()] = v.strip()
    return lines, vals


def write_env(lines, updates):
    out, seen = [], set()
    for line in lines:
        k = line.split("=", 1)[0].strip() if "=" in line and not line.lstrip().startswith("#") else None
        if k in updates:
            out.append(f"{k}={updates[k]}")
            seen.add(k)
        else:
            out.append(line)
    out += [f"{k}={v}" for k, v in updates.items() if k not in seen]
    ENV.write_text("\n".join(out) + "\n")
    os.chmod(ENV, 0o600)


def vercel_set(name, value, sensitive):
    cmd = ["vercel", "env", "add", name, "--environment", "production", "--force", "--yes", *VERCEL,
           "--sensitive" if sensitive else "--no-sensitive"]
    r = subprocess.run(cmd, input=value, text=True, capture_output=True)
    if r.returncode != 0:
        raise SystemExit(f"vercel env add {name} failed:\n{(r.stderr or r.stdout)[-600:]}")
    print(f"  Vercel production: {name} set")


def main():
    local_only = "--local" in sys.argv
    lines, vals = read_env()
    cid = vals.get("GOOGLE_GMAIL_CLIENT_ID") or input("Client ID of the 'Kindred Gmail' OAuth client: ").strip()
    if not re.fullmatch(r"[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com", cid):
        raise SystemExit("That doesn't look like a Google OAuth Client ID (…apps.googleusercontent.com). Nothing was changed.")
    secret = getpass.getpass("Client secret (hidden): ").strip()
    if len(secret) < 20 or not re.fullmatch(r"[A-Za-z0-9_-]+", secret):
        raise SystemExit("That doesn't look like a Google client secret (usually starts with GOCSPX-). Nothing was changed.")
    updates = dict(FIXED)
    updates["GOOGLE_GMAIL_CLIENT_ID"] = cid
    updates["GOOGLE_GMAIL_CLIENT_SECRET"] = secret
    updates["GMAIL_TOKEN_KEY"] = vals.get("GMAIL_TOKEN_KEY") or base64.urlsafe_b64encode(secrets.token_bytes(32)).rstrip(b"=").decode()
    updates["OUTREACH_SECRET"] = vals.get("OUTREACH_SECRET") or secrets.token_urlsafe(48)
    updates["CRON_SECRET"] = vals.get("CRON_SECRET") or secrets.token_urlsafe(32)
    write_env(lines, updates)
    print(f"Saved to {ENV} (values not shown).")
    if local_only:
        return
    for k, v in updates.items():
        vercel_set(k, v, sensitive=k in SENSITIVE)
    print("Done. Deploy again so the live site picks these up.")


if __name__ == "__main__":
    main()
