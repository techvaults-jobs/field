import Link from "next/link";
import { Brand } from "@/components/brand";
import { prisma } from "@/lib/db";
import { getBase } from "@/lib/hosts";
import { JoinForm } from "./join-form";

export const metadata = { title: "Become a polling unit agent" };
export const dynamic = "force-dynamic";

export default async function Join() {
  const [base, wards] = await Promise.all([
    getBase("field"),
    prisma.ward.findMany({
      orderBy: { code: "asc" },
      include: {
        pollingUnits: {
          orderBy: { code: "asc" },
          select: { id: true, code: true, name: true, _count: { select: { agents: { where: { status: "ACTIVE" } } } } },
        },
      },
    }),
  ]);
  return (
    <main>
      <header className="bg-brand-900 px-5 pt-8 pb-14 text-white">
        <Brand />
        <h1 className="mt-6 text-3xl font-bold">Be our eyes at your polling unit</h1>
        <p className="mt-2 text-white/80">
          Many polling units still need a party agent and field reporter. Stand for Shanana at your unit on election day — 16 January 2027 — and send live
          updates from your phone.
        </p>
      </header>
      <div className="-mt-8 px-4 pb-12">
        <JoinForm
          wards={wards.map((w) => ({
            id: w.id,
            label: `${w.code} · ${w.name}`,
            units: w.pollingUnits.map((u) => ({ id: u.id, label: `${u.code} — ${u.name}`, open: u._count.agents === 0 })),
          }))}
        />
        <p className="mt-6 text-center text-sm text-neutral-600">
          Already an agent? <Link href={`${base}/login`} className="font-semibold text-brand-700 underline">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
