import type { Locale } from "@/i18n/routing";
import type { Database } from "@/lib/supabase/database.types";

export type OutlineRow = Database["public"]["Functions"]["course_outline"]["Returns"][number];
export type OutlineLesson = {
  id: string;
  title: string;
  type: string | null;
  duration: number | null;
  free: boolean;
};
export type OutlineModule = { id: string; title: string; lessons: OutlineLesson[] };

const local = (ar: string | null, en: string | null, l: Locale) =>
  ((l === "ar" ? ar : en)?.trim() || (l === "ar" ? en : ar)?.trim() || "") as string;

/** Groups course_outline rows (one per lesson, in order) into modules. */
export function groupOutline(rows: OutlineRow[], l: Locale): OutlineModule[] {
  const modules: OutlineModule[] = [];
  for (const row of rows) {
    let m = modules.find((x) => x.id === row.module_id);
    if (!m) {
      m = { id: row.module_id, title: local(row.module_title_ar, row.module_title_en, l), lessons: [] };
      modules.push(m);
    }
    if (row.lesson_id) {
      m.lessons.push({
        id: row.lesson_id,
        title: local(row.lesson_title_ar, row.lesson_title_en, l),
        type: row.lesson_type,
        duration: row.duration_min,
        free: !!row.is_free_preview,
      });
    }
  }
  return modules;
}

export function neighbours(modules: OutlineModule[], lessonId: string) {
  const ids = modules.flatMap((m) => m.lessons.map((x) => x.id));
  const i = ids.indexOf(lessonId);
  return { prev: i > 0 ? ids[i - 1] : null, next: i >= 0 && i < ids.length - 1 ? ids[i + 1] : null };
}

export function progressPercent(done: number, total: number) {
  return total > 0 ? Math.floor((done / total) * 100) : 0;
}
