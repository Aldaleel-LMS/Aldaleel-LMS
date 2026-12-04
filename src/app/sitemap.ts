import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

// Public pages only. Course and article URLs join once the catalog exists (phase 2).
const PUBLIC_PATHS = ["", "/programs"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicEnv.NEXT_PUBLIC_SITE_URL;
  return PUBLIC_PATHS.map((path) => ({
    url: `${base}/ar${path}`,
    alternates: { languages: { ar: `${base}/ar${path}`, en: `${base}/en${path}` } },
  }));
}
