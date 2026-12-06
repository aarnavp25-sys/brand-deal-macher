"""Set the Unsplash key for the search-loading photo tunnel.

Usage, from the repo root, in YOUR OWN terminal (the key is typed hidden and never printed):
    python3 web/db/unsplash_secret.py            # web/.env.local and Vercel project "kindred" production
    python3 web/db/unsplash_secret.py --local    # only web/.env.local

Where the key is: unsplash.com/developers → Your apps → New Application (accept the API guidelines) → the app's page →
"Keys" → Access Key (NOT the Secret key). A new app is in "Demo" mode: 50 requests an hour, which Kindred's 24-hour cache
covers for a demo; apply for Production on the same page when real traffic comes.
Writes UNSPLASH_ACCESS_KEY. The live site needs a new deploy to pick it up. Python 3 stdlib only.
"""
import getpass, os, pathlib, re, subprocess, sys

ENV = pathlib.Path(__file__).resolve().parent.parent / ".env.local"
VERCEL = ["--project", "kindred", "--scope", "dragon-44d8"]


def main():
    key = getpass.getpass("Unsplash Access Key (hidden): ").strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{30,80}", key):
        raise SystemExit("That doesn't look like an Unsplash Access Key (about 43 letters/digits). Nothing was changed.")
    lines = ENV.read_text().splitlines() if ENV.exists() else []
    out, seen = [], False
    for line in lines:
        if line.split("=", 1)[0].strip() == "UNSPLASH_ACCESS_KEY":
            out.append(f"UNSPLASH_ACCESS_KEY={key}")
            seen = True
        else:
            out.append(line)
    if not seen:
        out.append(f"UNSPLASH_ACCESS_KEY={key}")
    ENV.write_text("\n".join(out) + "\n")
    os.chmod(ENV, 0o600)
    print(f"Saved to {ENV} (value not shown).")
    if "--local" in sys.argv:
        return
    r = subprocess.run(["vercel", "env", "add", "UNSPLASH_ACCESS_KEY", "--environment", "production", "--force", "--yes", *VERCEL,
                        "--sensitive"], input=key, text=True, capture_output=True)
    if r.returncode != 0:
        raise SystemExit(f"vercel env add failed:\n{(r.stderr or r.stdout)[-600:]}")
    print("  Vercel production: UNSPLASH_ACCESS_KEY set. Deploy again so the live site picks it up.")


if __name__ == "__main__":
    main()
