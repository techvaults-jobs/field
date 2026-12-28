import type { MetadataRoute } from "next";

// Not for search engines: the field and monitoring apps are private tools.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
