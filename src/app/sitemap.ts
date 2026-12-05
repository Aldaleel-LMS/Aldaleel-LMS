import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

const STATIC_PATHS = [
  "",
  "/programs",
  "/certifications",
  "/corporate",
  "/knowledge",
  "/news",
  "/about",
  "/atp",
  "/free",
  "/refund",
  "/contact",
  "/consulting",
  "/faq",
  "/verify",
  "/privacy",
  "/terms",
];

function entry(base: string, path: string, lastModified?: string): MetadataRoute.Sitemap[number] {
  return {
    url: `${base}/ar${path}`,
    lastModified,
    alternates: { languages: { ar: `${base}/ar${path}`, en: `${base}/en${path}` } },
  };
}

export const dynamic = "force-static";

// Course, program and article pages open by query string in the static build and are
// loaded from the database in the browser, so only the fixed pages are listed here.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicEnv.NEXT_PUBLIC_SITE_URL;
  return STATIC_PATHS.map((p) => entry(base, p));
}
