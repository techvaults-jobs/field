import { LogOut } from "lucide-react";
import { Brand } from "@/components/brand";
import { Landing } from "@/components/landing/landing";
import { currentAgent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmt } from "@/lib/figures";
import { getBase } from "@/lib/hosts";
import { logoutAgent } from "./actions";
import { FieldConsole } from "./console";

export const dynamic = "force-dynamic";

export default async function FieldHome() {
  // Signed out: the public front door. Signed in: the reporting console, so
  // agents only ever need one address.
  const agent = await currentAgent();
  if (!agent) return <Landing base={await getBase("field")} />;
  const unit = agent.pollingUnit;

  const header = (
    <header className="bg-brand-900 px-4 pt-5 pb-4 text-white">
      <div className="flex items-start justify-between gap-3">
        <Brand sub="Field report" />
        <form action={logoutAgent}>
          <button className="rounded-lg p-2 text-white/80 hover:bg-white/10" aria-label="Sign out">
            <LogOut className="size-5" />
          </button>
        </form>
      </div>
      <p className="mt-4 text-sm text-white/70">Signed in as</p>
      <p className="text-lg font-semibold">{agent.name}</p>
    </header>
  );

  if (!unit) {
    return (
      <main className="mx-auto min-h-dvh max-w-lg">
        {header}
        <div className="card m-4 p-5">
          <p className="font-semibold">You have not been given a polling unit yet.</p>
          <p className="mt-1 text-muted-foreground">Call your ward coordinator. Once they assign you, reload this page.</p>
        </div>
      </main>
    );
  }

  const [reports, photos] = await Promise.all([
    prisma.report.findMany({
      where: { pollingUnitId: unit.id },
      orderBy: { capturedAt: "desc" },
      take: 30,
      include: { agent: { select: { name: true } }, admin: { select: { name: true } } },
    }),
    prisma.photo.findMany({ where: { pollingUnitId: unit.id, agentId: agent.id }, orderBy: { createdAt: "desc" }, take: 6 }),
  ]);

  return (
    <main className="motion-page mx-auto min-h-dvh max-w-lg pb-16">
      {header}
      <section className="bg-brand-800 px-4 pb-5 text-white">
        <div className="rounded-2xl bg-white/10 p-4">
          <p className="text-xs font-semibold tracking-wider text-gold-300 uppercase">
            {unit.ward.code} · {unit.ward.name}
          </p>
          <p className="mt-1 text-lg leading-snug font-bold">
            PU {unit.code} — {unit.name}
          </p>
          {unit.registered2023 != null && (
            <p className="mt-1 text-xs text-white/65">2023 register: {fmt(unit.registered2023)} voters (reference only)</p>
          )}
        </div>
      </section>
      <FieldConsole
        unit={{
          registered: unit.registered,
          accredited: unit.accredited,
          votesCast: unit.votesCast,
          votesFor: unit.votesFor,
          votesAgainst: unit.votesAgainst,
          rejected: unit.rejected,
          isFinal: unit.isFinal,
          lastReportAt: unit.lastReportAt?.toISOString() ?? null,
        }}
        history={reports.map((r) => ({
          id: r.id,
          at: r.capturedAt.toISOString(),
          by: r.admin ? `${r.admin.name} (back office)` : (r.agent?.name ?? "—"),
          registered: r.registered,
          accredited: r.accredited,
          votesCast: r.votesCast,
          votesFor: r.votesFor,
          votesAgainst: r.votesAgainst,
          rejected: r.rejected,
          isFinal: r.isFinal,
          note: r.note,
        }))}
        photos={photos.map((p) => ({ id: p.id, kind: p.kind, comment: p.comment, at: p.createdAt.toISOString() }))}
      />
    </main>
  );
}
