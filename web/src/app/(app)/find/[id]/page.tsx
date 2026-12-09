import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireBrand } from "@/lib/auth";
import { getSearch } from "@/lib/searches";
import { chatView } from "@/lib/chat-view";
import { facets } from "@/lib/matching";
import { Chat } from "@/components/Chat";
import { agentEnabled } from "@/lib/agent";
import { agentCards, cardHandles } from "@/lib/agent/cards";

export const metadata: Metadata = { title: "Find creators" };

export default async function ChatPage({ params }: PageProps<"/find/[id]">) {
  const { id } = await params;
  const brand = await requireBrand(`/find/${id}`);
  const search = await getSearch(brand.id, id);
  if (!search) notFound();
  if (search.status === "done") redirect(`/results/${id}`);
  const agent = agentEnabled();
  const cards = agent ? await agentCards(search.results, cardHandles(search.messages)) : {};
  return <Chat initial={chatView(search)} facets={await facets()} agent={agent ? { cards } : undefined} />;
}
