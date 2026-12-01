import { requireAdmin } from "@/lib/admin/auth";
import { loadBoard } from "@/lib/admin/board";
import { CreatorBoard } from "./CreatorBoard";

/** /admin/creators: the creator database laid out like Kindred Board (user, 2026-12-01). */
export default async function AdminCreators() {
  await requireAdmin();
  const { rows, hidden } = await loadBoard();
  return <CreatorBoard rows={rows} hidden={hidden} />;
}
