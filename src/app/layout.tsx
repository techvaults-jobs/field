import type { Metadata, Viewport } from "next";
import { Caveat, Outfit } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

// Same faces as honshanana.com: Outfit for text, Caveat for the "Shanana!" hand.
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
const caveat = Caveat({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-caveat" });

export const metadata: Metadata = {
  title: { default: "Shanana 2027 · Field", template: "%s · Shanana 2027" },
  description: "Private election-day tools for the Shanana campaign.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = { themeColor: "#06281b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${caveat.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Toaster position="top-center" richColors closeButton toastOptions={{ classNames: { toast: "font-sans rounded-xl" } }} />
      </body>
    </html>
  );
}
