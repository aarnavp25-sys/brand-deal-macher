import { handle, jsonBody } from "@/lib/api";
import { chatView } from "@/lib/chat-view";
import { agentTurn } from "@/lib/agent";
import { agentCards } from "@/lib/agent/cards";

// A message can run up to 5 model calls plus a search with the AI review; give it time on Vercel.
export const maxDuration = 60;

/** POST /api/searches/:id/agent  { text }: one brand message through the agent harness (lib/agent). 404 unless
 *  AGENT_ENABLED=true (or the fake test model on a dev server). */
export async function POST(req: Request, ctx: RouteContext<"/api/searches/[id]/agent">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const body = await jsonBody(req);
    const t = await agentTurn(brand.id, id, body.text);
    return { chat: chatView(t.search), reply: t.reply, cards: await agentCards(t.search.results, t.reply.cards), steps: t.steps, fallback: t.fallback, next: t.next };
  });
}
