import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { StatusBadge } from "@/components/status-badge";
import { prisma } from "@/lib/db";
import { fmt, STATUS_LABEL, type UnitStatus } from "@/lib/figures";
import { getBase } from "@/lib/hosts";
import { loadUnits } from "@/lib/stats";

export const metadata = { title: "Polling units" };

const STATUSES = [...(Object.keys(STATUS_LABEL) as UnitStatus[]), "FLAGGED"] as const;

export default async function Units({ searchParams }: { searchParams: Promise<{ ward?: string; status?: string; q?: string }> }) {
  const sp = await searchParams;
  const [base, wards, all] = await Promise.all([
    getBase("monitor"),
    prisma.ward.findMany({ orderBy: { code: "asc" } }),
    loadUnits(sp.ward ? { wardId: sp.ward } : {}),
  ]);
  const q = sp.q?.trim().toLowerCase();
  const units = all.filter(
    (u) =>
      (!sp.status || (sp.status === "FLAGGED" ? u.flags.length > 0 : u.status === sp.status)) &&
      (!q || `${u.code} ${u.name} ${u.agents.map((a) => `${a.name} ${a.phone}`).join(" ")}`.toLowerCase().includes(q)),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-bold text-brand-900">Polling units <span className="text-base font-normal text-muted-foreground">({units.length})</span></h1>
        <AutoRefresh seconds={20} />
      </div>
      <form className="card flex flex-wrap items-end gap-3 p-3">
        <div>
          <label className="label text-xs" htmlFor="ward">Ward</label>
          <select id="ward" name="ward" defaultValue={sp.ward ?? ""} className="input py-1.5 text-sm">
            <option value="">All wards</option>
            {wards.map((w) => <option key={w.id} value={w.id}>{w.code} · {w.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label text-xs" htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={sp.status ?? ""} className="input py-1.5 text-sm">
            <option value="">Any status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s === "FLAGGED" ? "Flagged figures" : STATUS_LABEL[s]}</option>)}
          </select>
        </div>
        <div className="min-w-48 flex-1">
          <label className="label text-xs" htmlFor="q">Search</label>
          <input id="q" name="q" defaultValue={sp.q} placeholder="Unit name, code, agent or phone" className="input py-1.5 text-sm" />
        </div>
        <button className="btn-primary py-2 text-sm">Filter</button>
        {(sp.ward || sp.status || sp.q) && <Link href={`${base}/units`} className="btn-ghost py-2 text-sm">Clear</Link>}
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-2">Unit</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Agent</th>
              <th className="px-3 py-2 text-right">Reg.</th>
              <th className="px-3 py-2 text-right">Accr.</th>
              <th className="px-3 py-2 text-right">Cast</th>
              <th className="px-3 py-2 text-right">For</th>
              <th className="px-3 py-2 text-right">Against</th>
              <th className="px-3 py-2 text-right">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {units.map((u) => (
              <tr key={u.id} className={u.flags.length ? "bg-danger-soft/60" : "hover:bg-muted/60"}>
                <td className="px-4 py-2">
                  <Link href={`${base}/units/${u.id}`} className="font-medium text-primary hover:underline">{u.ward.code}/{u.code}</Link>
                  <p className="max-w-64 truncate text-xs text-muted-foreground" title={u.name}>{u.name}</p>
                  {u.flags.length > 0 && <p className="text-xs text-danger">⚠ {u.flags[0]}</p>}
                </td>
                <td className="px-3 py-2"><StatusBadge status={u.status} /></td>
                <td className="px-3 py-2 text-xs">{u.agents.map((a) => <div key={a.id}>{a.name}<br /><span className="text-muted-foreground">{a.phone}</span></div>)}{!u.agents.length && "—"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{u.registered != null ? fmt(u.registered) : <span className="text-muted-foreground" title="2023 register">{fmt(u.registered2023)}</span>}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(u.accredited)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(u.votesCast)}</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{fmt(u.votesFor)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(u.votesAgainst)}</td>
                <td className="px-3 py-2 text-right text-xs text-muted-foreground tabular-nums">
                  {u.lastReportAt?.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }) ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!units.length && <p className="p-8 text-center text-muted-foreground">No polling units match.</p>}
      </div>
      <p className="text-xs text-muted-foreground">Grey registered figures are from the 2023 register, shown until the agent reports the INEC figure for 2027.</p>
    </div>
  );
}
