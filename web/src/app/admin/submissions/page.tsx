import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { emailMap, listSubmissions, submissionCounts } from "@/lib/admin/data";
import { Chips, Json, PageHead, Pager, Pill, Table, num, one, pageNum, usd, when } from "../ui";

const STATUSES = ["queued", "scraping", "profiling", "listed", "review", "rejected", "already_listed"];
const SIZE = 50;

/** "Add a creator": every handle anyone suggested, who suggested it, and what the worker decided. */
export default async function AdminSubmissions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = STATUSES.includes(one(sp.status)) ? one(sp.status) : "";
  const page = pageNum(sp.page);
  const [list, counts, emails] = await Promise.all([
    listSubmissions({ status: status || undefined, limit: SIZE, offset: (page - 1) * SIZE }),
    submissionCounts(),
    emailMap(),
  ]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div>
      <PageHead kicker="Admin · add a creator" title="Added creators">
        Handles people suggested on /add-creator. The Mac worker scrapes each one, runs the video AI and lists it only if it fits
        (5K–100K, India-based, active in the last 45 days, a real creator). &ldquo;review&rdquo; ones wait for you on Kindred Board.
      </PageHead>
      <Chips
        items={[
          { label: "All", href: "/admin/submissions", active: !status, count: total },
          ...STATUSES.filter((s) => counts[s]).map((s) => ({ label: s.replace("_", " "), href: `/admin/submissions?status=${s}`, active: s === status, count: counts[s] })),
        ]}
      />
      <Table head={["Handle", "Added by", "Status", "Reason", "Followers", "India", "Tries", "AI", "Added", "Decided"]} empty={list.rows.length === 0}>
        {list.rows.map((r) => {
          const d = (r.detail ?? {}) as Record<string, unknown>;
          const who = emails.get(r.submitted_by as string);
          return (
            <tr key={r.id as string}>
              <td>
                <Link href={`/admin/creators/${r.username as string}`} className="mono font-semibold hover:underline">
                  @{r.username as string}
                </Link>
                {r.detail != null && (
                  <div className="max-w-[28ch]">
                    <Json value={r.detail} label="worker detail" />
                  </div>
                )}
              </td>
              <td>
                {r.submitted_by ? (
                  <Link href={`/admin/users/${r.submitted_by as string}`} className="mono text-xs hover:underline">
                    {who?.email ?? String(r.submitted_by).slice(0, 8)}
                  </Link>
                ) : (
                  <span className="mono text-xs">creator (Instagram login)</span>
                )}
              </td>
              <td>
                <Pill>{String(r.status).replace("_", " ")}</Pill>
              </td>
              <td className="max-w-[40ch] text-muted">{(r.reason as string) ?? "-"}</td>
              <td className="num text-base">{num(d.followers as number)}</td>
              <td className="mono">{(d.in_india as string) ?? "-"}</td>
              <td className="num text-base">{r.attempts as number}</td>
              <td className="num text-base">{usd(Number(r.cost_usd ?? 0))}</td>
              <td className="mono whitespace-nowrap text-xs">{when(r.created_at as string)}</td>
              <td className="mono whitespace-nowrap text-xs">{when(r.decided_at as string | null)}</td>
            </tr>
          );
        })}
      </Table>
      <Pager base={status ? `/admin/submissions?status=${status}` : "/admin/submissions"} page={page} total={list.total} size={SIZE} />
    </div>
  );
}
