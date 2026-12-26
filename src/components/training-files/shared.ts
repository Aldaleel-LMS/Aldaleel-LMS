import type { Tables } from "@/lib/supabase/database.types";

export type CourseFileRow = Pick<
  Tables<"course_files">,
  "id" | "kind" | "title_ar" | "title_en" | "storage_path" | "url" | "file_name" | "mime_type" | "size_bytes" | "created_at"
>;

export const FILE_COLUMNS = "id, kind, title_ar, title_en, storage_path, url, file_name, mime_type, size_bytes, created_at";

/** The file's title in the reader's language, falling back to the other one. */
export function fileTitle(f: Pick<CourseFileRow, "title_ar" | "title_en" | "file_name">, locale: string) {
  const first = locale === "ar" ? f.title_ar : f.title_en;
  const second = locale === "ar" ? f.title_en : f.title_ar;
  return first?.trim() || second?.trim() || f.file_name || "";
}
