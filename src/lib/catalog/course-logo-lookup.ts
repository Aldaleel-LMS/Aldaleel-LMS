import { createClient } from "@/lib/supabase/server";
import { REVALIDATE_EVENT } from "@/lib/runtime/async-element";

/**
 * Finds a course's slug and logo from whatever a page knows about it: its id,
 * its slug, or (on pages fed by functions that return only titles, such as
 * certificates) its Arabic or English title. All courses the reader may see are
 * read once per page load and shared by every logo on the page; a saved form
 * (revalidatePath) reads them again, so a new logo shows at once.
 */
export type CourseLogoEntry = { slug: string; logo_path: string | null };
export type CourseRef = { id?: string | null; slug?: string | null; title?: string | null };

type Row = { id: string; slug: string; title_ar: string; title_en: string; logo_path?: string | null };

export type CourseLogoLookup = {
  find: (ref: CourseRef) => CourseLogoEntry | undefined;
};

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

export function buildCourseLogoLookup(rows: Row[]): CourseLogoLookup {
  const byId = new Map<string, CourseLogoEntry>();
  const bySlug = new Map<string, CourseLogoEntry>();
  const byTitle = new Map<string, CourseLogoEntry>();
  for (const r of rows) {
    const entry = { slug: r.slug, logo_path: r.logo_path ?? null };
    byId.set(r.id, entry);
    bySlug.set(r.slug, entry);
    for (const t of [r.title_ar, r.title_en]) if (t) byTitle.set(norm(t), entry);
  }
  return {
    find: ({ id, slug, title }) =>
      (id ? byId.get(id) : undefined) ??
      (slug ? bySlug.get(slug) : undefined) ??
      (title ? byTitle.get(norm(title)) : undefined),
  };
}

let pending: Promise<CourseLogoLookup> | null = null;
if (typeof window !== "undefined") {
  window.addEventListener(REVALIDATE_EVENT, () => {
    pending = null;
  });
}

// Before the logo migration runs the column is missing. Asking for it anyway costs a failed
// request and a second one on every page, so the answer is remembered for the visit.
const NO_LOGO_COLUMN = "aldaleel:no-logo-column";

function logoColumnMissing() {
  try {
    return sessionStorage.getItem(NO_LOGO_COLUMN) === "1";
  } catch {
    return false;
  }
}

async function load(): Promise<CourseLogoLookup> {
  const supabase = await createClient();
  if (!logoColumnMissing()) {
    const withLogo = await supabase.from("courses").select("id, slug, title_ar, title_en, logo_path");
    if (!withLogo.error) return buildCourseLogoLookup(withLogo.data ?? []);
    // 42703: undefined column. Any other error (offline, timeout) is not remembered.
    if (withLogo.error.code === "42703") {
      try {
        sessionStorage.setItem(NO_LOGO_COLUMN, "1");
      } catch {
        /* private mode: ask again next time */
      }
    }
  }
  const plain = await supabase.from("courses").select("id, slug, title_ar, title_en");
  return buildCourseLogoLookup(plain.data ?? []);
}

export function courseLogoLookup(): Promise<CourseLogoLookup> {
  pending ??= load().catch(() => buildCourseLogoLookup([]));
  return pending;
}
