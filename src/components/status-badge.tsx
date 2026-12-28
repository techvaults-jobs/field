import { STATUS_LABEL, type UnitStatus } from "@/lib/figures";

const TONE: Record<UnitStatus, string> = {
  NO_AGENT: "bg-red-100 text-red-800",
  AWAITING: "bg-neutral-100 text-neutral-700",
  REPORTING: "bg-emerald-100 text-emerald-800",
  STALE: "bg-amber-100 text-amber-900",
  FINAL: "bg-brand-800 text-white",
};

export function StatusBadge({ status }: { status: UnitStatus }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE[status]}`}>{STATUS_LABEL[status]}</span>;
}
