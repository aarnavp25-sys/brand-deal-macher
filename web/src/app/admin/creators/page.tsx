import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { creatorFacets, listCreators } from "@/lib/admin/data";
import { compact, percent } from "@/lib/format";
import { PageHead, Pager, Pill, Table, num, one, pageNum, usd, when } from "../ui";

const SIZE = 50;
const SORTS = [
  ["followers", "Followers"],
  ["views", "Median views"],
  ["engagement", "Engagement"],
  ["recent", "Latest reel"],
  ["name", "Name"],
] as const;

/** The creator database (view creator_overview): search, filter, sort, open one. */
export default async function AdminCreators({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f = await creatorFacets();
  const q = one(sp.q).slice(0, 30);
  const category = f.categories.includes(one(sp.category)) ? one(sp.category) : "";
  const activity = f.activities.includes(one(sp.activity)) ? one(sp.activity) : "";
  const ai = f.aiStatuses.includes(one(sp.ai)) ? one(sp.ai) : "";
  const sort = SORTS.some(([s]) => s === one(sp.sort)) ? one(sp.sort) : "followers";
  const page = pageNum(sp.page);
  const list = await listCreators({ q, category, activity, ai, sort, limit: SIZE, offset: (page - 1) * SIZE });

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (activity) params.set("activity", activity);
  if (ai) params.set("ai", ai);
  if (sort !== "followers") params.set("sort", sort);
  const base = `/admin/creators${params.size ? `?${params}` : ""}`;

  return (
    <div>
      <PageHead kicker="Admin · creators" title="Creator database">
        Every creator Kindred has (view <span className="mono">creator_overview</span>: scrape + metrics + video-AI profile).
      </PageHead>

      <form method="get" className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto]">
        <input name="q" defaultValue={q} placeholder="Search @handle" className="field h-11 px-3" aria-label="Search handle" />
        <Select name="category" value={category} options={f.categories} all="All categories" />
        <Select name="activity" value={activity} options={f.activities} all="Any activity" />
        <Select name="ai" value={ai} options={f.aiStatuses} all="Any AI status" />
        <select name="sort" defaultValue={sort} className="field h-11 px-3" aria-label="Sort">
          {SORTS.map(([v, l]) => (
            <option key={v} value={v}>
              Sort: {l}
            </option>
          ))}
        </select>
        <button className="btn btn-primary h-11 px-6">Filter</button>
      </form>

      <Table head={["Creator", "Followers", "Category / niche", "Activity", "Median views", "Engagement", "Quality", "India", "AI", "Latest reel"]} empty={list.rows.length === 0}>
        {list.rows.map((c) => (
          <tr key={c.username as string}>
            <td>
              <Link href={`/admin/creators/${c.username as string}`} className="mono font-semibold hover:underline">
                @{c.username as string}
              </Link>
              {c.needs_review === true && <div className="mt-1"><Pill tone="failed">needs review</Pill></div>}
            </td>
            <td className="num text-base">{compact(c.followers as number)}</td>
            <td>
              {(c.category as string) ?? "-"}
              {typeof c.niche === "string" && <div className="max-w-[32ch] text-xs text-muted">{c.niche}</div>}
            </td>
            <td>
              <Pill>{(c.activity as string) ?? "-"}</Pill>
            </td>
            <td className="num text-base">{compact(c.median_views as number)}</td>
            <td className="num text-base">
              {percent(c.engagement_rate as number)}
              {c.engagement_estimated === true && <span className="text-muted"> est.</span>}
            </td>
            <td className="mono">{(c.quality as string) ?? "-"}</td>
            <td className="mono">{(c.in_india as string) ?? "-"}</td>
            <td className="mono text-xs">
              {(c.ai_status as string) ?? "-"}
              <div className="text-muted">{usd(Number(c.ai_cost ?? 0))}</div>
            </td>
            <td className="mono whitespace-nowrap text-xs">{when(c.last_reel_at as string | null)}</td>
          </tr>
        ))}
      </Table>
      <Pager base={base} page={page} total={list.total} size={SIZE} />
      <p className="mono mt-2 text-xs text-muted">{num(list.total)} creators match.</p>
    </div>
  );
}

function Select({ name, value, options, all }: { name: string; value: string; options: string[]; all: string }) {
  return (
    <select name={name} defaultValue={value} className="field h-11 px-3" aria-label={all}>
      <option value="">{all}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}
