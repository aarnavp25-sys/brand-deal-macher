"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** The password form, shown only to the owner's Google account (lib/admin/auth.ts decides that on the server). */
export function AdminLogin({ configured, email }: { configured: boolean; email: string }) {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true);
    setErr("");
    const r = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw }),
    }).catch(() => null);
    setPw("");
    if (r?.ok) {
      router.refresh();
      return;
    }
    const j = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
    setErr(j.error ?? "Could not reach the server. Try again.");
    setBusy(false);
  }

  return (
    <div className="mx-auto mt-10 max-w-md">
      <div className="card p-7 md:p-8">
        <p className="label">Admin · locked</p>
        <h1 className="display mt-2 text-4xl">Enter password</h1>
        <p className="mt-2 text-sm text-muted">
          Signed in as <span className="mono">{email}</span>. Only this Google account can see this page.
        </p>
        {configured ? (
          <form onSubmit={submit} className="mt-6">
            <label htmlFor="admin-pw" className="label">
              Password
            </label>
            <input
              id="admin-pw"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="field mt-2 h-12 w-full px-4 text-base"
            />
            {err && (
              <p role="alert" className="mt-3 text-sm font-medium text-accent-text">
                {err}
              </p>
            )}
            <button type="submit" disabled={busy || !pw} className="btn btn-primary mt-5 h-12 w-full text-base">
              {busy ? "Checking…" : "Open admin"}
            </button>
            <p className="mono mt-4 text-xs text-muted">5 wrong tries lock the form for 15 minutes. Every try is logged.</p>
          </form>
        ) : (
          <p className="mt-6 rounded-[12px] bg-surface-2 p-4 text-sm">
            No admin password is set on this server yet. On the Mac run <span className="mono">python3 web/db/admin_password.py</span>.
          </p>
        )}
      </div>
    </div>
  );
}

/** Ends the admin session (the Google sign-in stays). */
export function LockButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
        router.refresh();
      }}
      className="rounded-full border border-white/25 px-3 py-1.5 text-sm hover:bg-white/10"
    >
      Lock
    </button>
  );
}
