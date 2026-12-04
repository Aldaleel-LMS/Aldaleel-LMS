import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

const STATIC_PATHS = [
  "",
  "/programs",
  "/certifications",
  "/corporate",
  "/knowledge",
  "/news",
  "/about",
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

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.NEXT_PUBLIC_SITE_URL;
  const entries = STATIC_PATHS.map((p) => entry(base, p));
  try {
    // Anonymous client: RLS returns only published rows.
    const db = createClient<Database>(
      publicEnv.NEXT_PUBLIC_SUPABASE_URL,
      publicEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      {
        auth: { persistSession: false },
      },
    );
    const [programs, courses, articles, certs] = await Promise.all([
      db.from("programs").select("slug, updated_at").eq("status", "published"),
      db.from("courses").select("slug, updated_at").eq("status", "published"),
      db.from("articles").select("slug, type, updated_at").eq("status", "published"),
      db.from("professional_certifications").select("code").eq("is_active", true),
    ]);
    programs.data?.forEach((r) => entries.push(entry(base, `/programs/${r.slug}`, r.updated_at)));
    courses.data?.forEach((r) => entries.push(entry(base, `/courses/${r.slug}`, r.updated_at)));
    articles.data?.forEach((r) =>
      entries.push(entry(base, `/${r.type === "news" ? "news" : "knowledge"}/${r.slug}`, r.updated_at)),
    );
    certs.data?.forEach((r) => entries.push(entry(base, `/certifications/${r.code}`)));
  } catch {
    // The static pages are still listed if the database can't be reached.
  }
  return entries;
}
