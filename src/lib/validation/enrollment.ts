import { z } from "zod";
import { optionalDate, optionalNumber, optionalText, optionalUuid, uuid } from "./common";
import { DELIVERY_MODES } from "./catalog";

export const GROUP_STATUSES = ["draft", "open", "closed", "completed", "cancelled"] as const;
export const ENROLLMENT_STATUSES = ["pending", "confirmed", "cancelled", "completed"] as const;
export const ROLES = ["student", "trainer", "admin"] as const;

export const groupSchema = z
  .object({
    course_id: uuid,
    delivery_mode: z
      .enum(DELIVERY_MODES, { error: "invalid" })
      .or(z.literal(""))
      .optional()
      .transform((v) => (v ? v : null)),
    code: z.string({ error: "required" }).trim().min(1, "required"),
    starts_on: optionalDate,
    ends_on: optionalDate,
    capacity: optionalNumber(1, 1000)
      .refine((v) => v !== null, "required")
      .refine((v) => v === null || Number.isInteger(v), "number"),
    status: z.enum(GROUP_STATUSES, { error: "invalid" }),
    location_ar: optionalText(300),
    location_en: optionalText(300),
    notes_ar: optionalText(2000),
    notes_en: optionalText(2000),
  })
  .refine((v) => !v.starts_on || !v.ends_on || v.ends_on >= v.starts_on, {
    message: "dateOrder",
    path: ["ends_on"],
  });

export const enrollmentUpdateSchema = z.object({
  id: uuid,
  status: z.enum(ENROLLMENT_STATUSES, { error: "invalid" }),
  amount_due_lyd: optionalNumber(0, 10_000_000),
  staff_note: optionalText(2000),
  organization_id: optionalUuid,
});

/** "2027-01-10T09:00" from a datetime-local input, read as Libya time (UTC+2). */
export function libyaLocalToIso(value: string): string {
  return /[zZ]|[+-]\d{2}:\d{2}$/.test(value)
    ? new Date(value).toISOString()
    : new Date(`${value}:00+02:00`).toISOString();
}

/** The reverse of libyaLocalToIso: an ISO time as a datetime-local value in Libya time. */
export function isoToLibyaLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(Date.parse(iso) + 2 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 16);
}
