"""Set the settings for creator sign-in with Instagram (Meta Unified login).

Usage, from the repo root, in YOUR OWN terminal (the App Secret is typed hidden and never printed):
    python3 web/db/meta_secrets.py            # web/.env.local and Vercel project "kindred" production
    python3 web/db/meta_secrets.py --local    # only web/.env.local

Where the App Secret is: developers.facebook.com → My Apps → kindred → App settings → Basic → App secret → Show.
(The Meta app secret, NOT an "Instagram app secret": Unified login uses the Meta app id and secret.)

What it writes:
    META_APP_ID             Meta app id (not secret; kept from .env.local or asked)
    META_LOGIN_CONFIG_ID    Facebook Login for Business configuration "Kindred creator login" (not secret; kept or asked)
    META_REDIRECT_URI       the redirect URL registered in the App Dashboard
    META_APP_SECRET         typed by you (Sensitive on Vercel)
    CREATOR_SESSION_SECRET  random, signs the creator session cookie (kept if it already exists)
    CREATOR_TOKEN_KEY       random 32 bytes, encrypts creators' Meta tokens (kept if it exists: a new key would make
                            every stored token unreadable)
    PUBLIC_CONTACT_EMAIL    optional, shown on /privacy, /terms and /data-deletion (asked once)
The live site needs a new deploy to pick up changed variables. Python 3 stdlib only.
"""
import base64, getpass, os, pathlib, secrets, subprocess, sys

ENV = pathlib.Path(__file__).resolve().parent.parent / ".env.local"
VERCEL = ["--project", "kindred", "--scope", "dragon-44d8"]
IDS = ("META_APP_ID", "META_LOGIN_CONFIG_ID")  # not secret, but kept out of the public repo: read from .env.local or asked
FIXED = {
    "META_REDIRECT_URI": "https://kindred-eta-black.vercel.app/api/creator/instagram/callback",
}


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
    secret = getpass.getpass("Meta App Secret (hidden): ").strip()
    if len(secret) < 20 or not secret.isalnum():
        raise SystemExit("That doesn't look like a Meta App Secret (32 letters/digits). Nothing was changed.")
    contact = vals.get("PUBLIC_CONTACT_EMAIL", "")
    if not contact:
        contact = input("Contact email for the privacy/terms pages (Enter to skip): ").strip()
        if contact and "@" not in contact:
            raise SystemExit("That is not an email. Nothing was changed.")
    updates = dict(FIXED)
    for k in IDS:
        v = vals.get(k) or input(f"{k} (from the Meta App Dashboard): ").strip()
        if not v.isdigit():
            raise SystemExit(f"{k} must be digits. Nothing was changed.")
        updates[k] = v
    updates["META_APP_SECRET"] = secret
    updates["CREATOR_SESSION_SECRET"] = vals.get("CREATOR_SESSION_SECRET") or secrets.token_urlsafe(48)
    updates["CREATOR_TOKEN_KEY"] = vals.get("CREATOR_TOKEN_KEY") or base64.urlsafe_b64encode(secrets.token_bytes(32)).rstrip(b"=").decode()
    if contact:
        updates["PUBLIC_CONTACT_EMAIL"] = contact
    write_env(lines, updates)
    print(f"Saved to {ENV} (values not shown).")
    if local_only:
        return
    for k, v in updates.items():
        vercel_set(k, v, sensitive=k in ("META_APP_SECRET", "CREATOR_SESSION_SECRET", "CREATOR_TOKEN_KEY"))
    print("Done. Deploy again so the live site picks these up.")


if __name__ == "__main__":
    main()
