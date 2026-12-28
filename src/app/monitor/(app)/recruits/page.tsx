import { UnitDatalist } from "@/components/unit-datalist";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fieldUrl } from "@/lib/hosts";
import { RecruitActions } from "./recruit-actions";

export const metadata = { title: "Recruits" };

export default async function Recruits() {
  const [admin, url] = await Promise.all([requireAdmin(), fieldUrl()]);
  const [pending, handled, noAgent] = await Promise.all([
    prisma.recruit.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { ward: true, pollingUnit: { include: { _count: { select: { agents: { where: { status: "ACTIVE" } } } } } } } }),
    prisma.recruit.findMany({ where: { status: { not: "PENDING" } }, orderBy: { createdAt: "desc" }, take: 30, include: { ward: true, pollingUnit: true } }),
    prisma.pollingUnit.count({ where: { agents: { none: { status: "ACTIVE" } } } }),
  ]);
  const joinLink = `${url}/join`;

  return (
    <div className="space-y-5">
      {admin.role === "ADMIN" && <UnitDatalist />}
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Agent recruits</h1>
        <p className="text-sm text-neutral-600">
          {noAgent} polling units have no agent. Share the sign-up link in ward WhatsApp groups:{" "}
          <code className="rounded bg-neutral-100 px-1.5 py-0.5 text-brand-800">{joinLink}</code>
        </p>
      </div>
      <section className="card">
        <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Waiting for a call ({pending.length})</h2>
        <ul className="divide-y divide-neutral-100">
          {pending.map((r) => (
            <li key={r.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_auto]">
              <div className="text-sm">
                <p className="font-semibold">{r.name} · <a href={`tel:${r.phone}`} className="text-brand-700 hover:underline">{r.phone}</a></p>
                <p className="text-neutral-600">
                  {r.ward.code} · {r.ward.name}
                  {r.pollingUnit ? ` → PU ${r.pollingUnit.code} ${r.pollingUnit.name}` : " → any unit"}
                  {r.pollingUnit && r.pollingUnit._count.agents > 0 && <span className="ml-1 text-amber-700">(already has an agent)</span>}
                </p>
                <p className="text-xs text-neutral-500">
                  {r.votesHere ? "Votes at this unit" : "Votes elsewhere"} · {r.hasPvc ? "Has PVC" : "No PVC yet"} · signed up {r.createdAt.toLocaleDateString("en-NG")}
                </p>
                {r.note && <p className="mt-1 text-neutral-700 italic">“{r.note}”</p>}
              </div>
              {admin.role === "ADMIN" && <RecruitActions id={r.id} name={r.name} needsUnit={!r.pollingUnit} fieldUrl={url} />}
            </li>
          ))}
          {!pending.length && <li className="px-5 py-8 text-center text-neutral-500">No one waiting.</li>}
        </ul>
      </section>
      {handled.length > 0 && (
        <section className="card">
          <h2 className="border-b border-neutral-100 px-5 py-3 font-semibold">Recently handled</h2>
          <ul className="divide-y divide-neutral-100 text-sm">
            {handled.map((r) => (
              <li key={r.id} className="flex justify-between gap-3 px-5 py-2.5">
                <span>{r.name} · {r.phone} · {r.ward.code}{r.pollingUnit ? `/${r.pollingUnit.code}` : ""}</span>
                <span className={r.status === "APPROVED" ? "text-brand-700" : "text-neutral-500"}>{r.status === "APPROVED" ? "Made agent" : "Declined"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
