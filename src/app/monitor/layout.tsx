import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Monitoring", template: "%s · Monitoring" } };

export default function MonitorRoot({ children }: { children: React.ReactNode }) {
  return children;
}
