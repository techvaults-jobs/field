import { getBase } from "@/lib/hosts";

// The field app installs as its own phone app. Built per request because it
// lives at "/" on the field subdomain and at "/field" on the Railway URL.
export async function GET() {
  const base = await getBase("field");
  const start = base || "/";
  return Response.json(
    {
      id: "/field",
      name: "Shanana 2027 · Field Report",
      short_name: "Shanana Field",
      description: "Send polling-unit results and I-Reports to the Shanana situation room.",
      start_url: start,
      scope: base ? `${base}/` : "/",
      display: "standalone",
      orientation: "portrait",
      background_color: "#06281b",
      theme_color: "#06281b",
      lang: "en-NG",
      categories: ["productivity", "utilities"],
      icons: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
