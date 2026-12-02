import type { Draft } from "@/lib/brief";
import type { Msg, Search, Status } from "@/lib/searches";

/** A chat line for the browser: `editable` replaces the stored snapshot (`before`), which never leaves the server. */
export type ViewMsg = Omit<Msg, "before"> & { editable?: boolean };

/** What the browser gets for the chat screen: no user id, no results. */
export type ChatView = { id: string; status: Status; messages: ViewMsg[]; brief: Draft };

export function chatView(s: Search): ChatView {
  const messages = s.messages.map(({ before, ...m }) => (before ? { ...m, editable: true } : m));
  return { id: s.id, status: s.status, messages, brief: s.brief ?? {} };
}
