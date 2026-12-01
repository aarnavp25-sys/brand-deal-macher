import Link from "next/link";
import type { ReactNode } from "react";

/* Small building blocks for the admin pages (server components). Palette as everywhere: Oats ground, Espresso for
   structure, Persimmon only for small accents (meter fill, active tab). */

export function usd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "-";
  if (n === 0) return "$0";
  if (Math.abs(n) < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(2)}`;
}

export function bytes(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "-";
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${n} B`;
}

/** "1 Dec 2026, 14:05" in India time. */
export function when(iso: string | null | undefined): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function num(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "-";
  return n.toLocaleString("en-IN");
}

export function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-8">
      <p className="label">{kicker}</p>
      <h1 className="display mt-2 text-4xl md:text-5xl">{title}</h1>
      {children && <div className="mt-3 max-w-[70ch] leading-relaxed text-muted">{children}</div>}
    </div>
  );
}

export function Section({ title, note, children, right }: { title: string; note?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mt-12">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="display text-2xl md:text-3xl">{title}</h2>
          {note && <p className="mt-1 text-sm text-muted">{note}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, href }: { label: string; value: ReactNode; sub?: ReactNode; href?: string }) {
  const body = (
    <>
      <p className="label">{label}</p>
      <p className="num mt-2 text-4xl md:text-5xl">{value}</p>
      {sub && <p className="mono mt-1 text-xs text-muted">{sub}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card block p-5 transition-colors hover:border-muted">
      {body}
    </Link>
  ) : (
    <div className="card p-5">{body}</div>
  );
}

/** A used-of-total bar. Persimmon fill; turns warn-coloured above 80%. */
export function Meter({ used, total, label }: { used: number; total: number; label?: string }) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0;
  return (
    <div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={used} aria-label={label}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct >= 80 ? "var(--warn)" : "var(--accent)" }} />
      </div>
      <p className="mt-1.5 text-xs text-muted"><span className="num text-sm">{pct.toFixed(pct < 10 ? 1 : 0)}%</span> used</p>
    </div>
  );
}

const TONES: Record<string, string> = {
  done: "bg-espresso text-espresso-ink",
  listed: "bg-espresso text-espresso-ink",
  real: "bg-espresso text-espresso-ink",
  ok: "bg-espresso text-espresso-ink",
  failed: "bg-accent-soft text-accent-text",
  rejected: "bg-accent-soft text-accent-text",
  wrong: "bg-accent-soft text-accent-text",
};

export function Pill({ children, tone }: { children: ReactNode; tone?: string }) {
  const cls = TONES[tone ?? String(children)] ?? "bg-surface-2 text-ink";
  return <span className={`mono inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs ${cls}`}>{children}</span>;
}

/** Wide tables scroll sideways inside their card instead of breaking the page on phones. */
export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {head.map((h) => (
              <th key={h} className="label whitespace-nowrap px-4 py-3 font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-line/70 [&>tr:last-child]:border-0 [&_td]:px-4 [&_td]:py-3 [&_td]:align-top">{children}</tbody>
      </table>
      {empty && <p className="px-4 py-6 text-muted">Nothing here yet.</p>}
    </div>
  );
}

/** Filter chips that are plain links (server-rendered, no JS). */
export function Chips({ items }: { items: { label: string; href: string; active: boolean; count?: number }[] }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className="chip" aria-pressed={i.active}>
          {i.label}
          {i.count != null && <span className="mono ml-1.5 opacity-70">{i.count}</span>}
        </Link>
      ))}
    </div>
  );
}

export function Pager({ base, page, total, size }: { base: string; page: number; total: number; size: number }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return <p className="mono mt-3 text-xs text-muted">{num(total)} rows</p>;
  const link = (p: number) => `${base}${base.includes("?") ? "&" : "?"}page=${p}`;
  return (
    <div className="mt-4 flex items-center gap-3">
      {page > 1 ? (
        <Link href={link(page - 1)} className="btn btn-ghost h-9 px-4 text-sm">
          ← Prev
        </Link>
      ) : null}
      <span className="mono text-sm text-muted">
        page <span className="num text-base">{page}</span> of <span className="num text-base">{pages}</span> · <span className="num text-base">{num(total)}</span> rows
      </span>
      {page < pages ? (
        <Link href={link(page + 1)} className="btn btn-ghost h-9 px-4 text-sm">
          Next →
        </Link>
      ) : null}
    </div>
  );
}

/** Any JSON, pretty-printed, folded by default. */
export function Json({ value, label = "Raw JSON", open = false }: { value: unknown; label?: string; open?: boolean }) {
  return (
    <details className="card mt-3 p-0" open={open}>
      <summary className="label cursor-pointer px-4 py-3">{label}</summary>
      <pre className="mono max-h-[520px] overflow-auto border-t border-line px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap break-words">
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  );
}

/** One table cell for an unknown value: short text as is, objects as folded JSON. */
export function Cell({ v }: { v: unknown }) {
  if (v == null) return <span className="text-muted">-</span>;
  if (typeof v === "boolean") return <span className="mono">{String(v)}</span>;
  if (typeof v === "number") return <span className="num text-base">{v}</span>;
  if (typeof v === "string") {
    return v.length > 160 ? (
      <details>
        <summary className="cursor-pointer">{v.slice(0, 120)}…</summary>
        <p className="mt-1 max-w-[60ch] whitespace-pre-wrap break-words">{v}</p>
      </details>
    ) : (
      <span className="break-words">{v}</span>
    );
  }
  const s = JSON.stringify(v);
  return s.length > 80 ? (
    <details>
      <summary className="mono cursor-pointer text-xs">{s.slice(0, 60)}…</summary>
      <pre className="mono mt-1 max-h-72 max-w-[60ch] overflow-auto text-xs whitespace-pre-wrap break-words">{JSON.stringify(v, null, 2).slice(0, 20000)}</pre>
    </details>
  ) : (
    <span className="mono text-xs">{s}</span>
  );
}

export function pageNum(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n > 0 && n < 100000 ? n : 1;
}

export function one(raw: string | string[] | undefined): string {
  return (Array.isArray(raw) ? raw[0] : raw) ?? "";
}
