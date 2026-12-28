import { Landing } from "@/components/landing/landing";

export const dynamic = "force-dynamic";

// Only seen on the Railway URL or localhost; the real subdomains go straight
// to their app. Same front door as field.<domain>, plus a back-office link.
export default function Home() {
  return <Landing base="/field" monitorHref="/monitor" />;
}
