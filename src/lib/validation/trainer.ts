import { z } from "zod";
import { checkbox, optionalText, requiredText, uuid } from "./common";

export const ATTENDANCE_STATUSES = ["present", "late", "absent", "excused"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const attendanceEntrySchema = z.object({
  enrollment_id: uuid,
  status: z.enum(ATTENDANCE_STATUSES, { error: "invalid" }),
  note: optionalText(500),
});

/**
 * The attendance sheet posts `status:<enrollmentId>` and `note:<enrollmentId>`
 * pairs. Rows left without a status are skipped (not recorded yet).
 */
export function parseAttendanceSheet(raw: Record<string, string | string[]>) {
  const session = uuid.safeParse(raw.session_id);
  if (!session.success) return { ok: false as const, error: "invalid" };
  const entries: z.infer<typeof attendanceEntrySchema>[] = [];
  const fieldErrors: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!key.startsWith("status:") || typeof value !== "string" || value === "") continue;
    const enrollment_id = key.slice("status:".length);
    const note = raw[`note:${enrollment_id}`];
    const parsed = attendanceEntrySchema.safeParse({
      enrollment_id,
      status: value,
      note: typeof note === "string" ? note : undefined,
    });
    if (parsed.success) entries.push(parsed.data);
    else fieldErrors[`note:${enrollment_id}`] = parsed.error.issues[0]?.message ?? "invalid";
  }
  if (Object.keys(fieldErrors).length > 0) return { ok: false as const, fieldErrors };
  if (entries.length === 0) return { ok: false as const, error: "attendanceEmpty" };
  return { ok: true as const, sessionId: session.data, entries };
}

export const materialSchema = z.object({
  group_id: uuid,
  title_ar: requiredText(200),
  title_en: requiredText(200),
  description_ar: optionalText(1000),
  description_en: optionalText(1000),
  url: requiredText(1000).refine((v) => /^https:\/\/[^\s]+$/.test(v), "https"),
  is_visible: checkbox,
});
