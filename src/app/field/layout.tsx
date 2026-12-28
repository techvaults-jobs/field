import type { Metadata } from "next";

export const metadata: Metadata = { title: "Field" };

export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto min-h-dvh max-w-lg bg-[#f5f6f2]">{children}</div>;
}
