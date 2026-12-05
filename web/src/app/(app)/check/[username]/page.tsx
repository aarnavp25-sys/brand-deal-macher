import type { Metadata } from "next";
import Link from "next/link";
import { requireBrand } from "@/lib/auth";
import { checkState, creatorReport, type CheckState } from "@/lib/check";
import { normalizeHandle } from "@/lib/creators";
import { UserError } from "@/lib/errors";
import { CheckBox } from "@/components/check/CheckBox";
import { CheckLive } from "@/components/check/CheckLive";
import { Report } from "@/components/check/Report";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  return { title: `Check @${decodeURIComponent(username).replace(/^@/, "").slice(0, 30)}` };
}

/** One creator's report. A handle Kindred doesn't have yet is checked live; CheckLive starts it and refreshes this page
 *  as the numbers and then the AI part land. */
export default async function CheckCreatorPage({ params }: Props) {
  const raw = decodeURIComponent((await params).username);
  await requireBrand(`/check/${encodeURIComponent(raw)}`);

  let username: string;
  try {
    username = normalizeHandle(raw);
  } catch (e) {
    return (
      <Shell>
        <div role="alert" className="card mt-6 p-6">
          <p className="font-semibold">That doesn&rsquo;t look like an Instagram handle</p>
          <p className="mt-1 text-muted">{e instanceof UserError ? e.message : "Try again with the creator's handle."}</p>
        </div>
      </Shell>
    );
  }

  const state: CheckState = await checkState(username);
  const numbers = state.state === "ready" || (state.state === "working" && state.numbersReady);
  const report = numbers ? await creatorReport(username) : null;
  const aiPending = state.state === "working";

  return (
    <Shell>
      {!report && state.state !== "unavailable" && (
        <h1 className="display mt-6 text-3xl font-extrabold [overflow-wrap:anywhere] md:text-4xl">@{username}</h1>
      )}
      <CheckLive
        key={`${state.state}:${state.state === "working" ? `${state.stage}:${state.numbersReady}` : state.state === "ready" ? state.ai : ""}`}
        initial={state}
      />
      {report && <Report r={report} aiPending={aiPending} />}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Link href="/check" className="mono text-sm font-semibold uppercase tracking-[0.08em] text-accent-text">
          ← Check a creator
        </Link>
        <div className="md:w-[420px]">
          <CheckBox compact />
        </div>
      </div>
      {children}
    </div>
  );
}
