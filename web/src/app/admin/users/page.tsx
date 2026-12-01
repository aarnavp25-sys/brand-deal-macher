import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { listUsers } from "@/lib/admin/data";
import { Chips, PageHead, Pill, Table, num, one, usd, when } from "../ui";

const KINDS = [
  ["real", "Google accounts"],
  ["test", "Test brands"],
  ["anonymous", "Old anonymous"],
  ["all", "All"],
] as const;

/** Every account that ever signed in, with what they did. */
export default async function AdminUsers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const kind = KINDS.some(([k]) => k === one(sp.kind)) ? one(sp.kind) : "real";
  const users = await listUsers();
  const shown = kind === "all" ? users : users.filter((u) => u.kind === kind);
  const count = (k: string) => (k === "all" ? users.length : users.filter((u) => u.kind === k).length);

  return (
    <div>
      <PageHead kicker="Admin · users" title="Who signed in">
        Every account in Supabase Auth, newest sign-in first. Test brands come from web/db/test_login.py; anonymous accounts are from the
        2026-11-26 demo, before Google sign-in.
      </PageHead>
      <Chips items={KINDS.map(([k, label]) => ({ label, href: `/admin/users?kind=${k}`, active: k === kind, count: count(k) }))} />
      <Table head={["Account", "Name (chat / Google)", "Signed up", "Last sign-in", "Searches", "Added", "AI spend"]} empty={shown.length === 0}>
        {shown.map((u) => (
          <tr key={u.id}>
            <td>
              <Link href={`/admin/users/${u.id}`} className="font-semibold underline-offset-4 hover:underline">
                {u.email || "(anonymous)"}
              </Link>
              <div className="mt-1">
                <Pill tone={u.kind}>{u.provider}</Pill>
              </div>
            </td>
            <td>
              {u.chatName || "-"}
              {u.name && u.name !== u.chatName && <div className="text-xs text-muted">{u.name}</div>}
            </td>
            <td className="mono whitespace-nowrap text-xs">{when(u.created_at)}</td>
            <td className="mono whitespace-nowrap text-xs">{when(u.last_sign_in_at)}</td>
            <td className="num text-base">
              {num(u.searches)}
              {u.searches > 0 && <span className="text-muted"> ({u.searchesDone} done)</span>}
            </td>
            <td className="num text-base">{num(u.submissions)}</td>
            <td className="num text-base">{usd(u.aiCost)}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
