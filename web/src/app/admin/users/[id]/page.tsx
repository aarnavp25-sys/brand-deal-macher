import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getUser, listSearches, listSubmissions } from "@/lib/admin/data";
import { PageHead, Pill, Section, Stat, Table, usd, when } from "../../ui";

/** One account: who they are, every search and every creator they added. */
export default async function AdminUser({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const user = await getUser(id);
  if (!user) notFound();
  const [s, a] = await Promise.all([listSearches({ userId: id, limit: 500 }), listSubmissions({ userId: id, limit: 500 })]);
  const ai = s.rows.reduce((x, r) => x + r.ai_cost, 0);

  return (
    <div>
      <p className="mono mb-4 text-sm">
        <Link href="/admin/users" className="text-muted hover:text-ink">
          ← All users
        </Link>
      </p>
      <PageHead kicker={`Admin · user · ${user.provider}`} title={user.chatName || user.name || user.email || "Anonymous"}>
        <span className="mono">{user.email || "(no email)"}</span> · signed up {when(user.created_at)} · last sign-in {when(user.last_sign_in_at)}
      </PageHead>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Searches" value={s.total} sub={`${s.rows.filter((r) => r.status === "done").length} done`} />
        <Stat label="Creators added" value={a.total} />
        <Stat label="AI spend" value={usd(ai)} sub="their searches" />
      </div>

      <Section title="Searches">
        <Table head={["Search", "Categories", "Status", "Creators", "AI", "Started"]} empty={s.rows.length === 0}>
          {s.rows.map((r) => (
            <tr key={r.id}>
              <td>
                <Link href={`/admin/searches/${r.id}`} className="font-semibold underline-offset-4 hover:underline">
                  {r.title || "Untitled search"}
                </Link>
              </td>
              <td className="text-muted">{r.categories ?? "-"}</td>
              <td>
                <Pill>{r.status}</Pill>
              </td>
              <td className="num text-base">{r.creators ?? "-"}</td>
              <td className="num text-base">{usd(r.ai_cost)}</td>
              <td className="mono whitespace-nowrap text-xs">{when(r.created_at)}</td>
            </tr>
          ))}
        </Table>
      </Section>

      <Section title="Creators they added">
        <Table head={["Handle", "Status", "Reason", "AI", "Added"]} empty={a.rows.length === 0}>
          {a.rows.map((r) => (
            <tr key={r.id as string}>
              <td className="mono">@{r.username as string}</td>
              <td>
                <Pill>{r.status as string}</Pill>
              </td>
              <td className="max-w-[50ch] text-muted">{(r.reason as string) ?? "-"}</td>
              <td className="num text-base">{usd(Number(r.cost_usd ?? 0))}</td>
              <td className="mono whitespace-nowrap text-xs">{when(r.created_at as string)}</td>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}
