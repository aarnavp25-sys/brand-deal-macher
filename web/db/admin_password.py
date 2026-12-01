"""Set (or change) the password of the website's admin dashboard (/admin).

Usage, from the repo root, in YOUR OWN terminal (the password is typed hidden and never printed or stored):
    python3 web/db/admin_password.py             # set locally (web/.env.local) and on Vercel production
    python3 web/db/admin_password.py --local     # only web/.env.local (for `npm run dev` / `npm run start`)

What it writes (web/.env.local, and Vercel project "kindred" production as Sensitive variables):
    ADMIN_PASSWORD_HASH   scrypt hash of the password ("scrypt:N:r:p:salt:hash"); the password itself is stored nowhere
    ADMIN_SESSION_SECRET  random key that signs the admin session cookie (kept if it already exists)
    ADMIN_EMAILS          the Google account(s) allowed to see /admin at all (asked for if missing)
A new password ends every open admin session. The live site needs a new deploy to pick up changed variables.
Python 3 stdlib only (needs the `vercel` CLI, signed in, for the Vercel part).
"""
import base64, getpass, hashlib, os, pathlib, secrets, subprocess, sys

ENV = pathlib.Path(__file__).resolve().parent.parent / ".env.local"
N, R, P = 2 ** 15, 8, 1
VERCEL = ["--project", "kindred", "--scope", "dragon-44d8"]


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def make_hash(pw):
    salt = secrets.token_bytes(16)
    key = hashlib.scrypt(pw.encode(), salt=salt, n=N, r=R, p=P, dklen=32, maxmem=128 * N * R * 2)
    return f"scrypt:{N}:{R}:{P}:{b64(salt)}:{b64(key)}"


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
    for k, v in updates.items():
        if k not in seen:
            out.append(f"{k}={v}")
    ENV.write_text("\n".join(out) + "\n")
    os.chmod(ENV, 0o600)


def vercel_set(name, value, sensitive=True):
    cmd = ["vercel", "env", "add", name, "--environment", "production", "--force", "--yes", *VERCEL]
    cmd.append("--sensitive" if sensitive else "--no-sensitive")
    r = subprocess.run(cmd, input=value, text=True, capture_output=True)
    if r.returncode != 0:
        raise SystemExit(f"vercel env add {name} failed:\n{(r.stderr or r.stdout)[-600:]}")
    print(f"  Vercel production: {name} set")


def main():
    local_only = "--local" in sys.argv
    lines, vals = read_env()

    emails = vals.get("ADMIN_EMAILS", "")
    if not emails:
        emails = input("Google email allowed to open /admin: ").strip().lower()
        if "@" not in emails:
            raise SystemExit("That is not an email.")

    print("Choose the admin password (at least 12 characters; typing is hidden).")
    pw = getpass.getpass("Password: ")
    if len(pw) < 12:
        raise SystemExit("Too short: use at least 12 characters.")
    if getpass.getpass("Again: ") != pw:
        raise SystemExit("The two passwords do not match. Nothing changed.")

    updates = {
        "ADMIN_EMAILS": emails,
        "ADMIN_PASSWORD_HASH": make_hash(pw),
        "ADMIN_SESSION_SECRET": vals.get("ADMIN_SESSION_SECRET") or secrets.token_hex(32),
    }
    del pw
    write_env(lines, updates)
    print(f"  {ENV.name}: ADMIN_PASSWORD_HASH, ADMIN_SESSION_SECRET, ADMIN_EMAILS saved")

    if not local_only:
        for k, v in updates.items():
            vercel_set(k, v)
        print("Done. Redeploy the site so production uses the new password.")
    else:
        print("Done (local only). Restart the local server to use it.")


if __name__ == "__main__":
    main()
