/**
 * Training files of a course (documents as PDF, videos).
 *
 * The admin uploads them in the course page; they live in the private
 * "course-files" bucket and are readable only with course access (a confirmed
 * or completed enrollment), enforced by row level security. The limits below
 * match the table checks and the bucket settings in the migration.
 */
export const COURSE_FILE_BUCKET = "course-files";
/** Owner's limit (2026-12-15): 50 MB for documents and videos alike. */
export const COURSE_FILE_MAX_BYTES = 50 * 1024 * 1024;

export type CourseFileKind = "document" | "video";

export const COURSE_FILE_TYPES: Record<CourseFileKind, Record<string, string>> = {
  document: { "application/pdf": "pdf" },
  video: { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" },
};

export const COURSE_FILE_ACCEPT: Record<CourseFileKind, string> = {
  document: "application/pdf,.pdf",
  video: "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov",
};

export type CourseFileProblem = "type" | "tooBig" | "empty";

/** Why a picked file cannot be uploaded as this kind, or null when it can. */
export function courseFileProblem(
  kind: CourseFileKind,
  file: { type: string; size: number; name?: string },
): CourseFileProblem | null {
  if (file.size <= 0) return "empty";
  if (!(file.type in COURSE_FILE_TYPES[kind])) return "type";
  if (file.size > COURSE_FILE_MAX_BYTES) return "tooBig";
  return null;
}

/** Storage path of a new file: <course id>/<file id>.<ext>, the shape the database checks. */
export function courseFilePath(courseId: string, fileId: string, mime: string): string | null {
  for (const types of Object.values(COURSE_FILE_TYPES)) {
    const ext = types[mime];
    if (ext) return `${courseId}/${fileId}.${ext}`;
  }
  return null;
}

/** "12.4 MB" style size for the lists. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** A safe download name: the title (or original name) with only filename-safe characters, plus the extension. */
export function downloadName(title: string | null | undefined, fileName: string): string {
  const ext = /\.([A-Za-z0-9]{1,5})$/.exec(fileName)?.[1]?.toLowerCase() ?? "";
  const base = (title ?? fileName)
    .replace(/\.[A-Za-z0-9]{1,5}$/, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${base || "file"}${ext ? `.${ext}` : ""}`;
}
