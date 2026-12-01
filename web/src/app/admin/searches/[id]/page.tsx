import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { flatResults, getSearchFull, getUser } from "@/lib/admin/data";
import { Cell, Json, PageHead, Pill, Section, Stat, Table, num, usd, when } from "../../ui";

type Msg = { role: "assistant" | "user"; text: string; at?: string };

/** One search in full: the chat as the brand saw it, the brief, the creators shown, and every AI call it made. */
export default async function AdminSearch({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const got = await getSearchFull(id);
  if (!got) notFound();
  const s = got.search;
  const user = await getUser(s.user_id as string);
  const messages = (Array.isArray(s.messages) ? s.messages : []) as Msg[];
  const brief = (s.brief ?? {}) as Record<string, unknown>;
  const results = flatResults(s.results);
  const aiCost = got.calls.reduce((a, c) => a + Number(c.cost ?? 0), 0);

  return (
    <div>
      <p className="mono mb-4 text-sm">
        <Link href="/admin/searches" className="text-muted hover:text-ink">
          ← All searches
        </Link>
      </p>
      <PageHead kicker="Admin · search" title={(s.title as string) || "Untitled search"}>
        By{" "}
        <Link href={`/admin/users/${s.user_id as string}`} className="mono underline underline-offset-4">
          {user?.email || "(unknown)"}
        </Link>{" "}
        · started {when(s.created_at as string)} · last change {when(s.updated_at as string)}
      </PageHead>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Status" value={<Pill>{s.status as string}</Pill>} />
        <Stat label="Messages" value={messages.length} />
        <Stat label="Creators shown" value={results.length} />
        <Stat label="AI cost" value={usd(aiCost)} sub={`${got.calls.length} calls`} />
      </div>
      {typeof s.error === "string" && s.error && <p className="card mt-4 p-4 text-accent-text">Error: {s.error}</p>}

      <div className="mt-2 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <Section title="Chat">
          <ol className="space-y-3">
            {messages.map((m, i) => (
              <li key={i} className={m.role === "user" ? "flex justify-end" : "flex"}>
                <div
                  className={`max-w-[85%] rounded-[16px] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user" ? "bg-espresso text-espresso-ink" : "card"
                  }`}
                >
                  {m.text}
                  {m.at && <div className="mono mt-1.5 text-[11px] opacity-60">{when(m.at)}</div>}
                </div>
              </li>
            ))}
            {messages.length === 0 && <p className="text-muted">No messages.</p>}
          </ol>
        </Section>

        <Section title="Brief">
          <div className="card p-0">
            <dl className="divide-y divide-line text-sm">
              {Object.entries(brief).map(([k, v]) => (
                <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 px-4 py-2.5">
                  <dt className="label pt-0.5">{k.replace(/_/g, " ")}</dt>
                  <dd className="min-w-0">
                    <Cell v={v} />
                  </dd>
                </div>
              ))}
              {Object.keys(brief).length === 0 && <p className="px-4 py-3 text-muted">No brief yet.</p>}
            </dl>
          </div>
        </Section>
      </div>

      <Section title="Creators shown" note="In the order the brand saw them.">
        <Table head={["#", "Creator", "Followers", "Score", "Group", "Why"]} empty={results.length === 0}>
          {results.map((c, i) => (
            <tr key={`${c.username}-${i}`}>
              <td className="num text-base text-muted">{i + 1}</td>
              <td>
                <Link href={`/admin/creators/${c.username}`} className="mono font-semibold hover:underline">
                  @{c.username}
                </Link>
              </td>
              <td className="num text-base">{num(c.followers)}</td>
              <td className="num text-base">{c.score ?? "-"}</td>
              <td className="text-muted">{c.group ?? "-"}</td>
              <td className="max-w-[60ch] text-muted">{c.note ?? "-"}</td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="AI calls of this search">
        <Table head={["When", "Kind", "OK", "Tokens in / out", "Cost"]} empty={got.calls.length === 0}>
          {got.calls.map((c, i) => (
            <tr key={i}>
              <td className="mono whitespace-nowrap text-xs">{when(c.created_at as string)}</td>
              <td className="mono">{c.kind as string}</td>
              <td>
                <Pill tone={c.ok ? "ok" : "wrong"}>{c.ok ? "ok" : "failed"}</Pill>
              </td>
              <td className="num text-base">
                {num(c.tokens_in as number)} / {num(c.tokens_out as number)}
              </td>
              <td className="num text-base">{usd(Number(c.cost ?? 0))}</td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="Raw data">
        <Json value={s.results} label="results (JSON)" />
        <Json value={s.brief} label="brief (JSON)" />
        <Json value={s.messages} label="messages (JSON)" />
      </Section>
    </div>
  );
}
