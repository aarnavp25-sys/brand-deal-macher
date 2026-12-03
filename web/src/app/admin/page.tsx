import Link from "next/link";
import { notFound } from "next/navigation";
import { adminGate, passwordConfigured } from "@/lib/admin/auth";
import {
  dbStats,
  emailMap,
  listSearches,
  listSubmissions,
  listUsers,
  loginAttempts,
  openRouter,
  profilesAI,
  searchCounts,
  siteAI,
  submissionCounts,
  workerAI,
} from "@/lib/admin/data";
import { AdminLogin } from "./AdminLogin";
import { Meter, Pill, Section, Stat, Table, bytes, num, usd, when } from "./ui";

// Supabase free plan limits (supabase.com/pricing, 2026): 500 MB database, 1 GB file storage.
const DB_LIMIT = 500 * 1024 ** 2;
const STORAGE_LIMIT = 1024 ** 3;

/** /admin: the password form, or the overview (credits, people, latest activity, login log). */
export default async function AdminHome() {
  const gate = await adminGate();
  if (gate.kind === "hidden") notFound();
  if (gate.kind === "locked") return <AdminLogin configured={passwordConfigured()} email={gate.brand.email} />;

  const [or, site, worker, profiles, db, users, sc, subc, recentS, recentA, emails, attempts] = await Promise.all([
    openRouter(),
    siteAI(),
    workerAI(),
    profilesAI(),
    dbStats(),
    listUsers(),
    searchCounts(),
    submissionCounts(),
    listSearches({ limit: 8 }),
    listSubmissions({ limit: 8 }),
    emailMap(),
    loginAttempts(10),
  ]);

  const real = users.filter((u) => u.kind === "real");
  const test = users.filter((u) => u.kind === "test");
  const anon = users.filter((u) => u.kind === "anonymous");
  const subTotal = Object.values(subc).reduce((a, b) => a + b, 0);
  const queue = (subc.queued ?? 0) + (subc.scraping ?? 0) + (subc.profiling ?? 0);
  const creators = db.tables.find((t) => t.name === "creator_overview")?.rows ?? null;
  const siteLeft = Math.max(0, site.cap - site.spent);
  const email = (id: string) => emails.get(id)?.email ?? id.slice(0, 8);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label">Admin · overview</p>
          <h1 className="display mt-2 text-4xl md:text-5xl">Everything on Kindred</h1>
        </div>
        <p className="mono text-xs text-muted">Live from the database · {when(new Date().toISOString())} IST</p>
      </div>

      {/* ---------------- credits ---------------- */}
      <Section title="Credits" note="Real numbers: OpenRouter's own account API and the costs logged for every AI call.">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card border-espresso bg-espresso p-6 text-espresso-ink md:p-7">
            <p className="label !text-espresso-ink/70">OpenRouter balance · all AI on Kindred</p>
            {or.ok ? (
              <>
                <p className="num mt-3 text-6xl md:text-7xl">{usd(or.left)}</p>
                <p className="mono mt-1 text-sm opacity-80">
                  left of {usd(or.bought)} bought · {usd(or.used)} used
                </p>
                <div className="mt-5 [&_p]:!text-espresso-ink/75">
                  <Meter used={or.used} total={or.bought} label="OpenRouter credits used" />
                </div>
                <dl className="mono mt-5 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="opacity-70">Today</dt>
                    <dd className="num text-2xl">{usd(or.key.daily)}</dd>
                  </div>
                  <div>
                    <dt className="opacity-70">This week</dt>
                    <dd className="num text-2xl">{usd(or.key.weekly)}</dd>
                  </div>
                  <div>
                    <dt className="opacity-70">This month</dt>
                    <dd className="num text-2xl">{usd(or.key.monthly)}</dd>
                  </div>
                </dl>
                <p className="mono mt-1 text-xs opacity-60">Today / week / month = the website&rsquo;s API key (UTC days).</p>
                {or.budget && (
                  <p className="mono mt-4 border-t border-white/15 pt-4 text-sm">
                    Workspace {or.budget.interval} budget: {usd(or.budget.spent)} of {usd(or.budget.limit)} spent · {usd(or.budget.left)} left
                    {or.budget.resetsAt ? ` · resets ${when(or.budget.resetsAt)} IST` : ""}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3">{or.error}</p>
            )}
          </div>

          <div className="card p-6 md:p-7">
            <p className="label">Website AI · brand chat + creator review</p>
            <p className="num mt-3 text-6xl md:text-7xl">{usd(siteLeft)}</p>
            <p className="mono mt-1 text-sm text-muted">
              left of the {usd(site.cap)} cap · {usd(site.spent)} spent · {usd(site.today)} today
            </p>
            <div className="mt-5">
              <Meter used={site.spent} total={site.cap} label="Website AI cap used" />
            </div>
            <p className="mono mt-4 text-sm">
              AI is <strong>{site.enabled ? "ON" : "OFF"}</strong> on this server · {num(site.calls)} calls · {num(site.failed)} failed
            </p>
            <ul className="mono mt-2 space-y-1 text-sm text-muted">
              {site.byKind.map((k) => (
                <li key={k.kind}>
                  {k.kind}: {num(k.calls)} calls · {usd(k.cost)}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">When the cap is reached, new searches stop for everyone (LLM_TOTAL_CAP_USD on Vercel).</p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Add a creator · AI" value={usd(worker.total)} sub={`${usd(worker.today)} today · ${worker.handles} handles profiled · daily cap is set on the Mac worker`} />
          <Stat label="Creator profiles · video AI" value={usd(profiles.total)} sub={`${num(profiles.creators)} creators profiled (all runs)`} />
          <div className="card p-5">
            <p className="label">Supabase database</p>
            <p className="num mt-2 text-4xl md:text-5xl">{bytes(db.db_bytes)}</p>
            <p className="mono mb-3 mt-1 text-xs text-muted">of 500 MB on the free plan</p>
            <Meter used={db.db_bytes} total={DB_LIMIT} label="Database size" />
          </div>
          <div className="card p-5">
            <p className="label">Supabase file storage</p>
            <p className="num mt-2 text-4xl md:text-5xl">{bytes(db.storage_bytes)}</p>
            <p className="mono mb-3 mt-1 text-xs text-muted">{num(db.storage_objects)} files · of 1 GB free</p>
            <Meter used={db.storage_bytes} total={STORAGE_LIMIT} label="File storage" />
          </div>
        </div>
      </Section>

      {/* ---------------- numbers ---------------- */}
      <Section title="People and activity">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Google accounts" value={num(real.length)} sub={`+ ${test.length} test brands · ${anon.length} old anonymous`} href="/admin/users" />
          <Stat label="Searches" value={num(sc.total)} sub={`${sc.today} today · ${sc.byStatus.done ?? 0} done · ${sc.byStatus.failed ?? 0} failed`} href="/admin/searches" />
          <Stat label="Added creators" value={num(subTotal)} sub={`${subc.listed ?? 0} listed · ${queue} in queue · ${subc.review ?? 0} to review`} href="/admin/submissions" />
          <Stat label="Creators in database" value={num(creators)} sub={`${db.tables.length} tables and views`} href="/admin/creators" />
        </div>
      </Section>

      {/* ---------------- recent ---------------- */}
      <Section title="Latest searches" right={<Link href="/admin/searches" className="btn btn-ghost h-9 px-4 text-sm">All searches</Link>}>
        <Table head={["Search", "Brand", "Status", "Creators", "AI", "Started"]} empty={recentS.rows.length === 0}>
          {recentS.rows.map((s) => (
            <tr key={s.id}>
              <td>
                <Link href={`/admin/searches/${s.id}`} className="font-semibold underline-offset-4 hover:underline">
                  {s.title || "Untitled search"}
                </Link>
              </td>
              <td>
                <Link href={`/admin/users/${s.user_id}`} className="mono text-xs hover:underline">
                  {email(s.user_id)}
                </Link>
              </td>
              <td>
                <Pill>{s.status}</Pill>
              </td>
              <td className="num text-base">{s.creators ?? "-"}</td>
              <td className="num text-base">{usd(s.ai_cost)}</td>
              <td className="mono whitespace-nowrap text-xs">{when(s.created_at)}</td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="Latest added creators" right={<Link href="/admin/submissions" className="btn btn-ghost h-9 px-4 text-sm">All added creators</Link>}>
        <Table head={["Handle", "Added by", "Status", "Reason", "AI", "Added"]} empty={recentA.rows.length === 0}>
          {recentA.rows.map((r) => (
            <tr key={r.id as string}>
              <td className="mono">@{r.username as string}</td>
              <td>
                {r.submitted_by ? (
                  <Link href={`/admin/users/${r.submitted_by as string}`} className="mono text-xs hover:underline">
                    {email(r.submitted_by as string)}
                  </Link>
                ) : (
                  <span className="mono text-xs">creator (Instagram login)</span>
                )}
              </td>
              <td>
                <Pill>{r.status as string}</Pill>
              </td>
              <td className="max-w-[40ch] text-muted">{(r.reason as string) ?? "-"}</td>
              <td className="num text-base">{usd(Number(r.cost_usd ?? 0))}</td>
              <td className="mono whitespace-nowrap text-xs">{when(r.created_at as string)}</td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="Latest sign-ins" right={<Link href="/admin/users" className="btn btn-ghost h-9 px-4 text-sm">All users</Link>}>
        <Table head={["Account", "Name", "Searches", "Last sign-in"]} empty={real.length === 0}>
          {real.slice(0, 8).map((u) => (
            <tr key={u.id}>
              <td>
                <Link href={`/admin/users/${u.id}`} className="mono text-xs hover:underline">
                  {u.email}
                </Link>
              </td>
              <td>{u.chatName || u.name || "-"}</td>
              <td className="num text-base">{u.searches}</td>
              <td className="mono whitespace-nowrap text-xs">{when(u.last_sign_in_at)}</td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="Admin login log" note="Every password try on this page. 5 wrong tries in 15 minutes lock the form.">
        <Table head={["When", "Result", "IP", "Browser"]} empty={attempts.length === 0}>
          {attempts.map((a, i) => (
            <tr key={i}>
              <td className="mono whitespace-nowrap text-xs">{when(a.at as string)}</td>
              <td>
                <Pill tone={a.ok ? "ok" : "wrong"}>{a.ok ? "right" : "wrong"}</Pill>
              </td>
              <td className="mono text-xs">{(a.ip as string) ?? "-"}</td>
              <td className="max-w-[50ch] truncate text-xs text-muted">{(a.user_agent as string) ?? "-"}</td>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}
