import { NextResponse } from "next/server";
import { adminApi } from "@/lib/admin/auth";
import { boardCsv, loadBoard } from "@/lib/admin/board";

/** GET /api/admin/creators-export: every creator on the board as CSV. Owner with an admin session only, else 404. */
export async function GET() {
  if (!(await adminApi())) return NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const { rows } = await loadBoard();
  const day = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  return new NextResponse(boardCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kindred-creators-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
