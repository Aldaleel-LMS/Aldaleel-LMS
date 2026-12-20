import { z } from "zod";
import { email, optionalDate, optionalNumber, optionalText, optionalUuid, requiredText, uuid } from "./common";
import { PAY_METHODS } from "./registrar";
import { DELIVERY_MODES } from "./catalog";

export const GROUP_STATUSES = ["draft", "open", "closed", "completed", "cancelled"] as const;
export const ENROLLMENT_STATUSES = ["pending", "confirmed", "cancelled", "completed"] as const;
export const ROLES = ["student", "trainer", "registrar", "admin"] as const;

export const createUserSchema = z.object({
  name: requiredText(120, 2),
  email,
  password: z
    .string({ error: "required" })
    .min(8, "passwordShort")
    .max(72, "passwordLong")
    .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "passwordWeak"),
  role: z.enum(ROLES, { error: "invalid" }),
});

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

const dateTime = z
  .string({ error: "required" })
  .min(1, "required")
  .refine((v) => !Number.isNaN(Date.parse(v)), "invalid");

export const sessionSchema = z
  .object({
    group_id: uuid,
    // datetime-local values are interpreted in Libya time (UTC+2, no DST).
    starts_at: dateTime,
    ends_at: dateTime,
    title_ar: optionalText(200),
    title_en: optionalText(200),
    location_ar: optionalText(300),
    location_en: optionalText(300),
    meeting_url: optionalText(1000).refine((v) => v === null || /^https:\/\//.test(v), "https"),
  })
  .refine((v) => Date.parse(v.ends_at) > Date.parse(v.starts_at), {
    message: "dateOrder",
    path: ["ends_at"],
  });

export const enrollmentUpdateSchema = z.object({
  id: uuid,
  status: z.enum(ENROLLMENT_STATUSES, { error: "invalid" }),
  amount_due_lyd: optionalNumber(0, 10_000_000),
  staff_note: optionalText(2000),
  organization_id: optionalUuid,
});

export const transferSchema = z.object({
  enrollment_id: uuid,
  amount_lyd: optionalNumber(0.01, 10_000_000).refine((v) => v !== null, "required"),
  reference: requiredText(120),
  paid_on: optionalDate,
  payer_note: optionalText(1000),
});

export const recordPaymentSchema = z.object({
  enrollment_id: uuid,
  amount_lyd: optionalNumber(0.01, 10_000_000).refine((v) => v !== null, "required"),
  method: z.enum(PAY_METHODS, { error: "invalid" }),
  reference: optionalText(120),
  paid_on: optionalDate,
});

export const reviewPaymentSchema = z.object({
  id: uuid,
  decision: z.enum(["approved", "rejected"], { error: "invalid" }),
  review_note: optionalText(1000),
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
