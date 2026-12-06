import { handle, jsonBody } from "@/lib/api";
import { NEW_PER_DAY, brandSentToday, getGmail, queueEmails, targets, tracker } from "@/lib/outreach";

/** GET /api/outreach/search/:id: Gmail connection, the creators of this results page (who can be emailed), the tracker. */
export async function GET(_req: Request, ctx: RouteContext<"/api/outreach/search/[id]">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const [t, gmail, messages, sent] = await Promise.all([targets(brand.id, id), getGmail(brand.id), tracker(brand.id, id), brandSentToday(brand.id)]);
    return { gmail, targets: t.list, messages, sent_today: sent, per_day: NEW_PER_DAY };
  });
}

/** POST /api/outreach/search/:id  {offer, subject, usernames, bodies}: queue one email per chosen creator. */
export async function POST(req: Request, ctx: RouteContext<"/api/outreach/search/[id]">) {
  return handle(async (brand) => {
    const { id } = await ctx.params;
    const b = await jsonBody(req, 120_000);
    return queueEmails(brand.id, id, { offer: b.offer, subject: b.subject, usernames: b.usernames, bodies: b.bodies });
  });
}
