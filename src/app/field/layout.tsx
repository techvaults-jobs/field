import type { Metadata, Viewport } from "next";
import { ServiceWorker } from "@/components/install-app";

export const metadata: Metadata = {
  title: "Field",
  manifest: "/api/manifest",
  appleWebApp: { capable: true, title: "Shanana Field", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-180.png" },
};

export const viewport: Viewport = { themeColor: "#06281b", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ServiceWorker />
      {children}
    </>
  );
}
