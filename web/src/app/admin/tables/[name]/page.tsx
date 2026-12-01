import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { dbStats, tableRows } from "@/lib/admin/data";
import { Cell, PageHead, Pager, Table, num, pageNum } from "../../ui";

const SIZE = 25;

/** Raw rows of one table or view. Only names that exist in the public schema are accepted. */
export default async function AdminTable({ params, searchParams }: { params: Promise<{ name: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const { name } = await params;
  const sp = await searchParams;
  const db = await dbStats();
  const t = db.tables.find((x) => x.name === name);
  if (!t) notFound();
  const page = pageNum(sp.page);
  const { rows, error } = await tableRows(t.name, SIZE, (page - 1) * SIZE);
  const cols = rows.length ? Object.keys(rows[0]) : [];

  return (
    <div>
      <p className="mono mb-4 text-sm">
        <Link href="/admin/tables" className="text-muted hover:text-ink">
          ← All tables
        </Link>
      </p>
      <PageHead kicker={`Admin · ${t.kind}`} title={t.name}>
        {num(t.rows)} rows · {cols.length} columns. Long text and JSON are folded: click to open.
      </PageHead>
      {error ? (
        <p className="card p-5 text-accent-text">Could not read this {t.kind}: {error}</p>
      ) : (
        <>
          <Table head={cols} empty={rows.length === 0}>
            {rows.map((r, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td key={c} className="max-w-[40ch]">
                    <Cell v={r[c]} />
                  </td>
                ))}
              </tr>
            ))}
          </Table>
          <Pager base={`/admin/tables/${t.name}`} page={page} total={t.rows ?? rows.length} size={SIZE} />
        </>
      )}
    </div>
  );
}
