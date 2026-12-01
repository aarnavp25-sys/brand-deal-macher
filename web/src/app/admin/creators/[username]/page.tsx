import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { getCreator } from "@/lib/admin/data";
import { Cell, PageHead, Section, Table } from "../../ui";

/** Everything Kindred knows about one creator: profile, metrics, AI profile and the notes on each reel. */
export default async function AdminCreator({ params }: { params: Promise<{ username: string }> }) {
  await requireAdmin();
  const { username } = await params;
  const c = await getCreator(decodeURIComponent(username).toLowerCase());
  if (!c) notFound();
  const name = (c.overview?.username ?? c.profile?.username) as string;

  return (
    <div>
      <p className="mono mb-4 text-sm">
        <Link href="/admin/creators" className="text-muted hover:text-ink">
          ← All creators
        </Link>
      </p>
      <PageHead kicker="Admin · creator" title={`@${name}`}>
        <a href={`https://www.instagram.com/${name}/`} target="_blank" rel="noopener noreferrer" className="mono underline underline-offset-4">
          Open on Instagram ↗
        </a>
      </PageHead>

      <div className="grid gap-8 lg:grid-cols-2">
        {c.overview && (
          <Section title="Profile + AI">
            <Fields obj={c.overview} />
          </Section>
        )}
        {c.profile && (
          <Section title="Scraped profile">
            <Fields obj={c.profile} />
          </Section>
        )}
      </div>

      <Section title="Reel notes" note={`${c.reels.length} reels the video AI watched.`}>
        <Table head={["Reel", "Note"]} empty={c.reels.length === 0}>
          {c.reels.map((r, i) => (
            <tr key={i}>
              <td className="mono whitespace-nowrap text-xs">
                {(r.reel as string) ?? "-"}
                {typeof r.shortcode === "string" && (
                  <div>
                    <a href={`https://www.instagram.com/reel/${r.shortcode}/`} target="_blank" rel="noopener noreferrer" className="underline">
                      open ↗
                    </a>
                  </div>
                )}
              </td>
              <td>
                <Cell v={r.note} />
              </td>
            </tr>
          ))}
        </Table>
      </Section>
    </div>
  );
}

function Fields({ obj }: { obj: Record<string, unknown> }) {
  return (
    <div className="card p-0">
      <dl className="divide-y divide-line text-sm">
        {Object.entries(obj).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[10rem_1fr] gap-3 px-4 py-2.5">
            <dt className="label pt-0.5">{k.replace(/_/g, " ")}</dt>
            <dd className="min-w-0">
              <Cell v={v} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
