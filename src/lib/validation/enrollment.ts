import { z } from "zod";
import { optionalDate, optionalNumber, optionalText, optionalUuid, requiredText, uuid } from "./common";

export const GROUP_STATUSES = ["draft", "open", "closed", "completed", "cancelled"] as const;
export const GROUP_AUDIENCES = ["individual", "organization"] as const;
export const ORGANIZATION_TYPES = ["government", "private", "bank", "company"] as const;
export const ENROLLMENT_STATUSES = ["pending", "confirmed", "cancelled", "completed"] as const;
export const ROLES = ["student", "trainer", "org_admin", "admin"] as const;

export const groupSchema = z
  .object({
    course_id: uuid,
    delivery_option_id: z
      .string()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || uuid.safeParse(v).success, "invalid"),
    code: z
      .string({ error: "required" })
      .trim()
      .min(2, "tooShort")
      .max(40, "tooLong")
      .regex(/^[A-Za-z0-9-]+$/, "code"),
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
    audience: z.enum(GROUP_AUDIENCES, { error: "invalid" }).default("individual"),
    organization_name: optionalText(200),
    organization_type: z
      .string()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || (ORGANIZATION_TYPES as readonly string[]).includes(v), "invalid"),
    organization_email: z
      .string()
      .trim()
      .max(254, "tooLong")
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "email"),
  })
  .refine((v) => !v.starts_on || !v.ends_on || v.ends_on >= v.starts_on, {
    message: "dateOrder",
    path: ["ends_on"],
  })
  .refine((v) => v.audience === "individual" || v.organization_name !== null, {
    message: "required",
    path: ["organization_name"],
  })
  // An individual group keeps no organization details.
  .transform((v) =>
    v.audience === "individual"
      ? { ...v, organization_name: null, organization_type: null, organization_email: null }
      : v,
  );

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
  method: z.enum(["cash", "bank_transfer"], { error: "invalid" }),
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
