import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const portals = ["learn", "trainer", "org", "admin", "account", "auth"];
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: portals.flatMap((p) => [`/ar/${p}`, `/en/${p}`]),
    },
    sitemap: `${publicEnv.NEXT_PUBLIC_SITE_URL}/sitemap.xml`,
  };
}
