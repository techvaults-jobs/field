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

const RELOAD_ON_STALE_FILES = `(function(){function r(){try{var k="fm_reloaded_at",n=Date.now();if(n-(+sessionStorage.getItem(k)||0)<30000)return;sessionStorage.setItem(k,String(n))}catch(e){}location.reload()}
addEventListener("error",function(e){var t=e.target;if(t&&(t.tagName==="SCRIPT"||t.tagName==="LINK")&&/\\/_next\\/static\\//.test(t.src||t.href||""))r()},true);
addEventListener("unhandledrejection",function(e){if(/ChunkLoadError|Loading chunk|Failed to load chunk/i.test(String(e.reason&&e.reason.message||e.reason)))r()})})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${caveat.variable}`}>
      <head>
        {/* Runs before the app's own files: if one of them fails to load (the page came
            from the previous version during a deploy), reload once to get the new one. */}
        <script dangerouslySetInnerHTML={{ __html: RELOAD_ON_STALE_FILES }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Toaster position="top-center" richColors closeButton toastOptions={{ classNames: { toast: "font-sans rounded-xl" } }} />
      </body>
    </html>
  );
}
