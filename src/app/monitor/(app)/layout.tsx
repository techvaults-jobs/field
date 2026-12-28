import { LogOut } from "lucide-react";
import { Brand } from "@/components/brand";
import { MonitorNav } from "@/components/monitor-nav";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getBase } from "@/lib/hosts";
import { logoutAdmin } from "../actions";

export const dynamic = "force-dynamic";

export default async function MonitorShell({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [base, pending] = await Promise.all([getBase("monitor"), prisma.recruit.count({ where: { status: "PENDING" } })]);
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="bg-brand-900 p-4 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col">
        <div className="mb-4 flex items-center justify-between lg:mb-8">
          <Brand sub="Monitoring" />
        </div>
        <MonitorNav base={base} pendingRecruits={pending} />
        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-sm lg:mt-auto">
          <div className="min-w-0">
            <p className="truncate font-medium">{admin.name}</p>
            <p className="text-xs text-white/60">{admin.role === "ADMIN" ? "Admin" : "Viewer"}</p>
          </div>
          <form action={logoutAdmin}>
            <button className="rounded-lg p-2 text-white/70 hover:bg-white/10" aria-label="Sign out"><LogOut className="size-4" /></button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 lg:p-8">{children}</main>
    </div>
  );
}
