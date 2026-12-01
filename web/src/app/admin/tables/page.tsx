import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { dbStats } from "@/lib/admin/data";
import { PageHead, Pill, Table, bytes, num } from "../ui";

/** Every table and view in the database's public schema, with row counts and size. */
export default async function AdminTables() {
  await requireAdmin();
  const db = await dbStats();
  const tables = db.tables.filter((t) => t.kind !== "view");
  const views = db.tables.filter((t) => t.kind === "view");

  return (
    <div>
      <PageHead kicker="Admin · database" title="All tables">
        The whole Supabase &ldquo;database&rdquo; project (schema public): {bytes(db.db_bytes)} in total, {num(db.auth_users)} accounts in Auth (see Users). Open
        any table to read its rows.
      </PageHead>
      <Table head={["Name", "Kind", "Rows", "Size"]}>
        {[...tables, ...views].map((t) => (
          <tr key={t.name}>
            <td>
              <Link href={`/admin/tables/${t.name}`} className="mono font-semibold hover:underline">
                {t.name}
              </Link>
            </td>
            <td>
              <Pill>{t.kind}</Pill>
            </td>
            <td className="num text-base">{num(t.rows)}</td>
            <td className="num text-base">{bytes(t.bytes)}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
