import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireBrand } from "@/lib/auth";
import { getSearch, listSearches } from "@/lib/searches";
import { chatView } from "@/lib/chat-view";
import { facets } from "@/lib/matching";
import { Chat } from "@/components/Chat";
import { ChatFrame } from "@/components/ChatFrame";
import { agentEnabled } from "@/lib/agent";
import { agentCards, cardHandles } from "@/lib/agent/cards";

export const metadata: Metadata = { title: "Find creators" };

export default async function ChatPage({ params }: PageProps<"/find/[id]">) {
  const { id } = await params;
  const brand = await requireBrand(`/find/${id}`);
  const [search, searches] = await Promise.all([getSearch(brand.id, id), listSearches(brand.id)]);
  if (!search) notFound();
  if (search.status === "done") redirect(`/results/${id}`);
  const agent = agentEnabled();
  const cards = agent ? await agentCards(search.results, cardHandles(search.messages)) : {};
  // ChatGPT-style screen (user, 2026-12-11): it covers the whole window (the app header too), sidebar on the left,
  // the conversation scrolls in the middle and the message box stays at the bottom.
  return (
    <ChatFrame items={searches} active={id} me={{ name: brand.name, email: brand.email, avatar: brand.avatar }}>
      <Chat initial={chatView(search)} facets={await facets()} agent={agent ? { cards } : undefined} />
    </ChatFrame>
  );
}
