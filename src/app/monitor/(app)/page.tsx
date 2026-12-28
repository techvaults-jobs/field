import { AlertTriangle, Camera } from "lucide-react";
import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { ShareBar } from "@/components/share-bar";
import { StatusBadge } from "@/components/status-badge";
import { prisma } from "@/lib/db";
import { FIGURE_KEYS, FIGURE_LABELS, fmt, pct } from "@/lib/figures";
import { getBase } from "@/lib/hosts";
import { byWard, loadUnits, totals } from "@/lib/stats";

export const metadata = { title: "Overview" };

const time = (d: Date) => d.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });

function Tile({ label, value, sub, href }: { label: string; value: string; sub?: string; href?: string }) {
  const body = (
    <div className="card h-full p-4">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
  return href ? <Link href={href} className="block hover:opacity-90">{body}</Link> : body;
}

export default async function Overview() {
  const [base, units, feed, photos] = await Promise.all([
    getBase("monitor"),
    loadUnits(),
    prisma.report.findMany({
      orderBy: { createdAt: "desc" },
      take: 12,
      include: { pollingUnit: { include: { ward: true } }, agent: { select: { name: true } }, admin: { select: { name: true } } },
    }),
    prisma.photo.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { pollingUnit: { include: { ward: true } } } }),
  ]);
  const t = totals(units);
  const wards = byWard(units);
  const flagged = units.filter((u) => u.flags.length);
  const stale = units.filter((u) => u.status === "STALE");
  const tally = t.votesFor + t.votesAgainst;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Election day overview</h1>
          <p className="text-sm text-muted-foreground">House of Representatives · Oshodi–Isolo Federal Constituency I · latest figure from each polling unit</p>
        </div>
        <AutoRefresh />
      </div>

      <section className="card grid gap-6 p-5 md:grid-cols-[1fr_1.4fr]">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase"><i className="size-2.5 rounded-sm bg-for" /> For Shanana (APC)</p>
            <p className="text-4xl font-black tabular-nums text-foreground">{fmt(t.votesFor)}</p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase"><i className="size-2.5 rounded-sm bg-against" /> Against (others)</p>
            <p className="text-4xl font-black tabular-nums text-foreground">{fmt(t.votesAgainst)}</p>
          </div>
          <p className="col-span-2 text-sm text-muted-foreground">
            {tally ? (
              <>Lead: <b className="text-foreground">{t.votesFor >= t.votesAgainst ? "+" : "−"}{fmt(Math.abs(t.votesFor - t.votesAgainst))}</b> from {t.reporting} reporting units</>
            ) : (
              "No counts yet."
            )}
          </p>
        </div>
        <div className="flex flex-col justify-center">
          <ShareBar forV={t.votesFor} against={t.votesAgainst} height="h-5" />
          <p className="mt-3 text-xs text-muted-foreground">Running counts change through the day. Only units marked final ({t.final}) have result-sheet figures.</p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Tile label="Units reporting" value={`${t.reporting}/${t.units}`} sub={`${pct(t.reporting, t.units)}% coverage`} href={`${base}/units?status=REPORTING`} />
        <Tile label="Final results" value={fmt(t.final)} sub={`${pct(t.final, t.units)}% of units`} href={`${base}/units?status=FINAL`} />
        <Tile label="Units with agent" value={fmt(t.withAgent)} sub={`${t.units - t.withAgent} need one`} href={`${base}/units?status=NO_AGENT`} />
        <Tile label="Flags" value={fmt(t.flagged)} sub="figures that don't add up" href={`${base}/units?status=FLAGGED`} />
        <Tile label="Registered" value={fmt(t.registered)} sub="INEC, reported units" />
        <Tile label="Accredited" value={fmt(t.accredited)} sub={t.turnoutReg ? `${pct(t.turnoutAcc, t.turnoutReg)}% turnout` : undefined} />
        <Tile label="Votes cast" value={fmt(t.votesCast)} />
        <Tile label="Rejected" value={fmt(t.rejected)} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card overflow-hidden">
          <h2 className="border-b border-border px-5 py-3 font-semibold">By ward</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-2">Ward</th>
                  <th className="px-3 py-2 text-right">Reporting</th>
                  <th className="px-3 py-2 text-right">Accredited</th>
                  <th className="px-3 py-2 text-right">For</th>
                  <th className="px-3 py-2 text-right">Against</th>
                  <th className="w-40 px-4 py-2">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {wards.map((w) => (
                  <tr key={w.wardId} className="hover:bg-muted/60">
                    <td className="px-4 py-2.5">
                      <Link href={`${base}/units?ward=${w.wardId}`} className="font-medium text-primary hover:underline">{w.code} · {w.name}</Link>
                      <p className="text-xs text-muted-foreground">{w.t.withAgent}/{w.t.units} with agent{w.t.flagged ? ` · ${w.t.flagged} flagged` : ""}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{w.t.reporting}/{w.t.units}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{fmt(w.t.accredited)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{fmt(w.t.votesFor)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{fmt(w.t.votesAgainst)}</td>
                    <td className="px-4 py-2.5"><ShareBar forV={w.t.votesFor} against={w.t.votesAgainst} height="h-2.5" labels={false} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2 className="flex items-center gap-2 border-b border-border px-5 py-3 font-semibold"><AlertTriangle className="size-4 text-warning" /> Needs attention</h2>
          <ul className="max-h-96 divide-y divide-border overflow-y-auto text-sm">
            {flagged.map((u) => (
              <li key={u.id} className="px-5 py-2.5">
                <Link href={`${base}/units/${u.id}`} className="font-medium text-primary hover:underline">{u.ward.code}/{u.code} {u.name}</Link>
                <p className="text-xs text-danger">⚠ {u.flags.join(" · ")}</p>
              </li>
            ))}
            {stale.slice(0, 15).map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-2 px-5 py-2.5">
                <Link href={`${base}/units/${u.id}`} className="truncate text-brand-800 hover:underline">{u.ward.code}/{u.code} {u.name}</Link>
                <StatusBadge status="STALE" />
              </li>
            ))}
            {!flagged.length && !stale.length && <li className="px-5 py-6 text-center text-muted-foreground">Nothing needs attention.</li>}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card">
          <h2 className="border-b border-border px-5 py-3 font-semibold">Latest updates</h2>
          <ul className="divide-y divide-border text-sm">
            {feed.map((r) => (
              <li key={r.id} className="flex gap-3 px-5 py-2.5">
                <span className="w-12 shrink-0 text-xs text-muted-foreground tabular-nums">{time(r.createdAt)}</span>
                <div className="min-w-0">
                  <Link href={`${base}/units/${r.pollingUnitId}`} className="font-medium text-primary hover:underline">
                    {r.pollingUnit.ward.code}/{r.pollingUnit.code} {r.pollingUnit.name}
                  </Link>
                  {r.isFinal && <span className="ml-2 rounded bg-brand-800 px-1.5 text-[10px] font-bold text-white">FINAL</span>}
                  <p className="text-xs text-muted-foreground">
                    {FIGURE_KEYS.filter((k) => r[k] != null).map((k) => `${FIGURE_LABELS[k].split(" (")[0]}: ${fmt(r[k])}`).join(" · ")}
                    {(r.admin || r.agent) && ` — ${r.admin ? `${r.admin.name} (office)` : r.agent?.name}`}
                  </p>
                </div>
              </li>
            ))}
            {!feed.length && <li className="px-5 py-6 text-center text-muted-foreground">No reports yet.</li>}
          </ul>
        </section>
        <section className="card">
          <h2 className="flex items-center justify-between border-b border-border px-5 py-3 font-semibold">
            <span className="flex items-center gap-2"><Camera className="size-4" /> I-Reports</span>
            <Link href={`${base}/photos`} className="text-sm font-normal text-primary hover:underline">All</Link>
          </h2>
          <div className="grid grid-cols-3 gap-2 p-3">
            {photos.map((p) => (
              <Link key={p.id} href={`${base}/units/${p.pollingUnitId}`} className="group relative block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${p.id}`} alt={p.comment ?? ""} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                <span className="absolute inset-x-0 bottom-0 truncate rounded-b-lg bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                  {p.kind === "INCIDENT" ? "⚠ " : ""}{p.pollingUnit.ward.code}/{p.pollingUnit.code}
                </span>
              </Link>
            ))}
            {!photos.length && <p className="col-span-3 py-6 text-center text-sm text-muted-foreground">No pictures yet.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
