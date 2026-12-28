import type { Metadata } from "next";

export const metadata: Metadata = { title: "Field" };

export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return children;
}
