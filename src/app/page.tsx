import Link from "next/link";
import { Brand } from "@/components/brand";

// Only seen on the Railway URL or localhost; the real subdomains go straight
// to their app.
export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-brand-900 p-6 text-white">
      <Brand size="lg" />
      <div className="grid w-full max-w-sm gap-3">
        <Link href="/field" className="btn-gold text-lg">Field reporting</Link>
        <Link href="/monitor" className="btn border border-white/30 text-lg text-white hover:bg-white/10">Monitoring (back office)</Link>
      </div>
    </main>
  );
}
