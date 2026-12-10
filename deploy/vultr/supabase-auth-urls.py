"""Let Google sign-in work on the new Vultr domain: add https://DOMAIN/** to the Supabase project's Auth Redirect URLs.
Without it, Supabase refuses the redirect back to the site after Google sign-in.

  python3 deploy/vultr/supabase-auth-urls.py                    show the current Site URL and Redirect URLs
  python3 deploy/vultr/supabase-auth-urls.py DOMAIN             show what would change (dry run)
  python3 deploy/vultr/supabase-auth-urls.py DOMAIN --apply     add https://DOMAIN/** (old URLs are kept)
  python3 deploy/vultr/supabase-auth-urls.py DOMAIN --apply --site-url   also make https://DOMAIN the Site URL
                                                                         (do this only when Vultr is the main site)
Uses SUPABASE_ACCESS_TOKEN + NEXT_PUBLIC_SUPABASE_URL from web/.env.local (Management API). Prints no secrets.
Python 3 stdlib only.
"""
import json, pathlib, re, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
env = {}
for line in (ROOT / "web" / ".env.local").read_text().splitlines():
    if "=" in line and not line.lstrip().startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
token = env.get("SUPABASE_ACCESS_TOKEN") or sys.exit("SUPABASE_ACCESS_TOKEN missing in web/.env.local")
ref = re.match(r"https://([a-z0-9]+)\.supabase\.co", env.get("NEXT_PUBLIC_SUPABASE_URL", ""))
ref = ref.group(1) if ref else sys.exit("NEXT_PUBLIC_SUPABASE_URL missing in web/.env.local")
API = f"https://api.supabase.com/v1/projects/{ref}/config/auth"


def call(method, body=None):
    req = urllib.request.Request(API, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json",
                                          "User-Agent": "kindred-deploy"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


args = [a for a in sys.argv[1:] if not a.startswith("--")]
apply, site = "--apply" in sys.argv, "--site-url" in sys.argv
cfg = call("GET")
allow = [u.strip() for u in (cfg.get("uri_allow_list") or "").split(",") if u.strip()]
print("Site URL:      ", cfg.get("site_url"))
print("Redirect URLs: ", *(allow or ["(none)"]), sep="\n  ")
if not args:
    sys.exit(0)

domain = args[0].strip().lower().removeprefix("https://").removeprefix("http://").strip("/")
if not re.fullmatch(r"[a-z0-9.-]+\.[a-z]{2,}", domain):
    sys.exit(f"not a domain: {domain}")
want = f"https://{domain}/**"
change = {}
if want not in allow:
    change["uri_allow_list"] = ",".join(allow + [want])
if site and cfg.get("site_url") != f"https://{domain}":
    change["site_url"] = f"https://{domain}"
if not change:
    print("\nnothing to change")
    sys.exit(0)
print("\nwould change:" if not apply else "\nchanging:", json.dumps(change, indent=2))
if apply:
    call("PATCH", change)
    print("done. Check: Google sign-in on", f"https://{domain}/login")
else:
    print("(dry run; add --apply to change it)")
