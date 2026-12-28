import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { ShareBar } from "@/components/share-bar";
import { StatusBadge } from "@/components/status-badge";
import { TallyChart } from "@/components/tally-chart";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { anomalies, FIGURE_KEYS, FIGURE_LABELS, fmt, unitStatus } from "@/lib/figures";
import { getBase } from "@/lib/hosts";
import { CorrectionForm } from "./correction-form";

export const metadata = { title: "Polling unit" };

const at = (d: Date) => d.toLocaleString("en-NG", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "Africa/Lagos" });

export default async function UnitDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [admin, base, unit] = await Promise.all([
    requireAdmin(),
    getBase("monitor"),
    prisma.pollingUnit.findUnique({
      where: { id },
      include: {
        ward: true,
        agents: { orderBy: { createdAt: "asc" } },
        reports: { orderBy: { capturedAt: "desc" }, include: { agent: { select: { name: true } }, admin: { select: { name: true } } } },
        photos: { orderBy: { createdAt: "desc" }, include: { agent: { select: { name: true } } } },
      },
    }),
  ]);
  if (!unit) notFound();
  const active = unit.agents.filter((a) => a.status === "ACTIVE");
  const status = unitStatus({ isFinal: unit.isFinal, lastReportAt: unit.lastReportAt, agentCount: active.length });
  const flags = anomalies(unit);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`${base}/units?ward=${unit.wardId}`} className="text-sm text-primary hover:underline">← {unit.ward.code} · {unit.ward.name}</Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-brand-900">PU {unit.code} — {unit.name}</h1>
          <StatusBadge status={status} />
          <span className="ml-auto"><AutoRefresh /></span>
        </div>
      </div>

      {flags.length > 0 && (
        <div className="rounded-xl border border-danger/20 bg-danger-soft p-4 text-sm text-danger">
          <p className="font-semibold">Figures don&apos;t add up</p>
          <ul className="ml-4 list-disc">{flags.map((f) => <li key={f}>{f}</li>)}</ul>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {FIGURE_KEYS.map((k) => (
          <div key={k} className="card p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase">
              {k === "votesFor" && <i className="size-2.5 rounded-sm bg-for" />}
              {k === "votesAgainst" && <i className="size-2.5 rounded-sm bg-against" />}
              {FIGURE_LABELS[k]}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{fmt(unit[k])}</p>
            {k === "registered" && unit.registered2023 != null && <p className="text-xs text-muted-foreground">2023: {fmt(unit.registered2023)}</p>}
          </div>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Running count</h2>
          <TallyChart points={unit.reports.map((r) => ({ at: r.capturedAt, votesFor: r.votesFor, votesAgainst: r.votesAgainst }))} />
          <div className="mt-4"><ShareBar forV={unit.votesFor ?? 0} against={unit.votesAgainst ?? 0} /></div>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Agents</h2>
          {unit.agents.length ? (
            <ul className="space-y-2 text-sm">
              {unit.agents.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{a.name} {a.status === "DISABLED" && <span className="text-xs text-danger">(disabled)</span>}</p>
                    <p className="text-xs text-muted-foreground">
                      <a href={`tel:${a.phone}`} className="hover:underline">{a.phone}</a> · last seen {a.lastSeenAt ? at(a.lastSeenAt) : "never"}
                    </p>
                  </div>
                  <a href={`https://wa.me/234${a.phone.slice(1)}`} target="_blank" rel="noreferrer" className="btn-ghost px-2.5 py-1.5 text-xs">WhatsApp</a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No agent yet. <Link href={`${base}/recruits`} className="text-primary underline">Check recruits</Link> or <Link href={`${base}/agents`} className="text-primary underline">add one</Link>.</p>
          )}
        </section>
      </div>

      {unit.photos.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">I-Reports ({unit.photos.length})</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {unit.photos.map((p) => (
              <a key={p.id} href={`/api/photos/${p.id}`} target="_blank" rel="noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${p.id}`} alt={p.comment ?? ""} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />
                <p className="mt-1 text-xs text-muted-foreground">{at(p.createdAt)} · {p.kind === "RESULT_SHEET" ? "Result sheet" : p.kind === "INCIDENT" ? "⚠ Incident" : "Situation"}</p>
                {p.comment && <p className="text-sm">{p.comment}</p>}
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="card overflow-x-auto">
        <h2 className="border-b border-border px-5 py-3 font-semibold">Full history ({unit.reports.length})</h2>
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-2">Time</th>
              <th className="px-3 py-2">By</th>
              {FIGURE_KEYS.map((k) => <th key={k} className="px-3 py-2 text-right">{FIGURE_LABELS[k].split(" (")[0].replace("Votes ", "").replace(" voters", "")}</th>)}
              <th className="px-3 py-2">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {unit.reports.map((r) => (
              <tr key={r.id} className={r.adminId ? "bg-gold-100/50" : ""}>
                <td className="px-4 py-2 whitespace-nowrap tabular-nums">{at(r.capturedAt)}{r.isFinal && <span className="ml-1.5 rounded bg-brand-800 px-1 text-[10px] font-bold text-white">FINAL</span>}</td>
                <td className="px-3 py-2 text-xs">{r.admin ? `${r.admin.name} (office)` : r.agent?.name}</td>
                {FIGURE_KEYS.map((k) => <td key={k} className="px-3 py-2 text-right tabular-nums">{r[k] != null ? fmt(r[k]) : ""}</td>)}
                <td className="px-3 py-2 text-xs text-muted-foreground">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!unit.reports.length && <p className="p-6 text-center text-muted-foreground">No reports yet.</p>}
      </section>

      {admin.role === "ADMIN" && (
        <section className="card p-5">
          <h2 className="font-semibold">Back-office entry</h2>
          <p className="mb-3 text-sm text-muted-foreground">For figures phoned in, or to correct a mistake. It is added to the history — nothing is overwritten.</p>
          <CorrectionForm pollingUnitId={unit.id} />
        </section>
      )}
    </div>
  );
}
