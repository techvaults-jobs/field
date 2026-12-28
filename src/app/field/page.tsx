import { Check, LogOut, MapPin } from "lucide-react";
import { Avatar } from "@/components/dashboard";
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

  const first = agent.name.split(/\s+/)[0];
  const header = (
    <header className="relative isolate overflow-hidden bg-brand-900 px-4 pt-5 pb-5 text-white">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgb(241_196_15/0.2),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgb(57_164_83/0.3),transparent_60%)]" />
      <div className="flex items-center justify-between gap-3">
        <Brand sub="Field report" />
        <form action={logoutAgent}>
          <button className="flex items-center gap-1.5 rounded-xl border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/10" aria-label="Sign out">
            <LogOut className="size-4" /> Sign out
          </button>
        </form>
      </div>
      <div className="mt-5 flex items-center gap-3">
        <Avatar name={agent.name} className="size-11 bg-gold-500 text-sm text-brand-950" />
        <div>
          <p className="text-sm text-white/70">Welcome back,</p>
          <p className="text-xl leading-tight font-bold">{first}</p>
        </div>
      </div>
      {unit && (
        <div className="mt-4 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold-500 text-brand-950"><MapPin className="size-5" /></span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-wider text-gold-300 uppercase">{unit.ward.code} · {unit.ward.name}</p>
              <p className="mt-0.5 leading-snug font-bold">PU {unit.code} — {unit.name}</p>
              {unit.registered2023 != null && <p className="mt-0.5 text-xs text-white/60">2023 register: {fmt(unit.registered2023)} voters (reference only)</p>}
            </div>
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Today's checklist">
            {[
              ["Register", unit.registered != null],
              ["Accredited", unit.accredited != null],
              ["Live count", unit.votesFor != null || unit.votesAgainst != null],
              ["Final", unit.isFinal],
            ].map(([label, done]) => (
              <li key={label as string} className="text-center">
                <div className={`h-1.5 rounded-full ${done ? "bg-gold-500" : "bg-white/15"}`} />
                <p className={`mt-1.5 flex items-center justify-center gap-1 text-[10px] font-semibold ${done ? "text-white" : "text-white/55"}`}>
                  {done && <Check className="size-3 text-gold-300" />}
                  {label as string}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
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
