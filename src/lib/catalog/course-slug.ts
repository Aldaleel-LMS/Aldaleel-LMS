/** A course's address, from its English name: "PgMP Exam Preparation" → "pgmp-exam-preparation". */
export function courseSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
  return slug || "course";
}
