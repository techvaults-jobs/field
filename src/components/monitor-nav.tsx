"use client";

import { Camera, Download, LayoutDashboard, MapPin, UserPlus, Users, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function MonitorNav({ base, pendingRecruits }: { base: string; pendingRecruits: number }) {
  const path = usePathname();
  const items = [
    { href: base || "/", label: "Overview", icon: LayoutDashboard, exact: true },
    { href: `${base}/units`, label: "Polling units", icon: MapPin },
    { href: `${base}/photos`, label: "I-Reports", icon: Camera },
    { href: `${base}/agents`, label: "Agents", icon: Users },
    { href: `${base}/recruits`, label: "Recruits", icon: UserPlus, badge: pendingRecruits },
    { href: `${base}/team`, label: "Team", icon: ShieldCheck },
  ];
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col">
      {items.map(({ href, label, icon: Icon, exact, badge }) => {
        const active = exact ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
            <Icon className="size-4" />
            {label}
            {!!badge && <span className="ml-auto rounded-full bg-gold-500 px-1.5 text-xs font-bold text-brand-950">{badge}</span>}
          </Link>
        );
      })}
      <a href="/api/export" className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white">
        <Download className="size-4" /> Export units CSV
      </a>
      <a href="/api/export?type=history" className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white">
        <Download className="size-4" /> Export history CSV
      </a>
    </nav>
  );
}
