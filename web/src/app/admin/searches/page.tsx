import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { emailMap, listSearches, searchCounts } from "@/lib/admin/data";
import { Chips, PageHead, Pager, Pill, Table, one, pageNum, usd, when } from "../ui";

const STATUSES = ["done", "chatting", "ready", "searching", "failed"];
const SIZE = 50;

/** Every search by every brand, newest first. */
export default async function AdminSearches({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = STATUSES.includes(one(sp.status)) ? one(sp.status) : "";
  const page = pageNum(sp.page);
  const [list, counts, emails] = await Promise.all([
    listSearches({ status: status || undefined, limit: SIZE, offset: (page - 1) * SIZE }),
    searchCounts(),
    emailMap(),
  ]);

  return (
    <div>
      <PageHead kicker="Admin · searches" title="Past searches">
        Every brand&rsquo;s chat, brief and results. Open one to read the whole conversation.
      </PageHead>
      <Chips
        items={[
          { label: "All", href: "/admin/searches", active: !status, count: counts.total },
          ...STATUSES.map((s) => ({ label: s, href: `/admin/searches?status=${s}`, active: s === status, count: counts.byStatus[s] ?? 0 })),
        ]}
      />
      <Table head={["Search", "Brand", "Categories", "Status", "Creators", "AI", "Started"]} empty={list.rows.length === 0}>
        {list.rows.map((s) => {
          const who = emails.get(s.user_id);
          return (
            <tr key={s.id}>
              <td>
                <Link href={`/admin/searches/${s.id}`} className="font-semibold underline-offset-4 hover:underline">
                  {s.title || "Untitled search"}
                </Link>
                {s.error && <div className="mt-1 text-xs text-accent-text">{s.error.slice(0, 120)}</div>}
              </td>
              <td>
                <Link href={`/admin/users/${s.user_id}`} className="mono text-xs hover:underline">
                  {who?.email ?? s.user_id.slice(0, 8)}
                </Link>
                {who && who.kind !== "real" && <div className="mt-1"><Pill>{who.kind}</Pill></div>}
              </td>
              <td className="text-muted">{s.categories ?? "-"}</td>
              <td>
                <Pill>{s.status}</Pill>
              </td>
              <td className="num text-base">{s.creators ?? "-"}</td>
              <td className="num text-base">{usd(s.ai_cost)}</td>
              <td className="mono whitespace-nowrap text-xs">{when(s.created_at)}</td>
            </tr>
          );
        })}
      </Table>
      <Pager base={status ? `/admin/searches?status=${status}` : "/admin/searches"} page={page} total={list.total} size={SIZE} />
    </div>
  );
}
