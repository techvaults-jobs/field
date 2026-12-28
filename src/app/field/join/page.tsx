import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { prisma } from "@/lib/db";
import { getBase } from "@/lib/hosts";
import { CREDITS, PhotoCredit } from "@/components/photo-credit";
import pollingUnit from "../../../../public/images/polling-unit-2023.webp";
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
  const open = wards.reduce((n, w) => n + w.pollingUnits.filter((u) => u._count.agents === 0).length, 0);
  return (
    <AuthShell
      photo={pollingUnit}
      photoAlt="Voters, INEC officials and a voting cubicle at a polling unit during the 2023 general election"
      photoPosition="object-center"
      credit={<PhotoCredit {...CREDITS.pollingUnit} />}
      eyebrow="Be part of the change"
      title={<>Be our eyes at <span className="text-gold-500">your polling unit</span></>}
      lead={
        <>
          <b className="text-white">{open}</b> polling units still need a party agent and field reporter. Stand for Shanana at your unit on 16 January 2027 and
          send live updates from your phone.
        </>
      }
      homeHref={base || "/"}
      brandSub="Become an agent"
      footer={
        <>
          Already an agent? <Link href={`${base}/login`} className="font-semibold text-primary underline-offset-4 hover:underline">Sign in</Link>
        </>
      }
    >
      <JoinForm
        wards={wards.map((w) => ({
          id: w.id,
          label: `${w.code} · ${w.name}`,
          units: w.pollingUnits.map((u) => ({ id: u.id, label: `${u.code} — ${u.name}`, open: u._count.agents === 0 })),
        }))}
      />
    </AuthShell>
  );
}
