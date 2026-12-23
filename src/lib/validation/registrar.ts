import { z } from "zod";
import {
  email,
  optionalDate,
  optionalInt,
  optionalNumber,
  optionalPhone,
  optionalText,
  optionalUuid,
  uuid,
} from "./common";

// Messages are translation keys under "Forms.errors".

export const REQUEST_DECISIONS = ["contacted", "converted", "closed"] as const;
export const PAY_METHODS = ["cash", "bank_transfer", "cheque", "card", "mobile"] as const;

const password = z
  .string({ error: "required" })
  .min(8, "passwordShort")
  .max(72, "tooLong")
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "passwordWeak");

export const traineeAccountSchema = z
  .object({
    full_name_ar: optionalText(120),
    full_name_en: optionalText(120),
    email,
    phone: optionalPhone,
    password,
    group_id: optionalUuid,
    request_id: optionalUuid,
  })
  .refine((v) => v.full_name_ar || v.full_name_en, { message: "required", path: ["full_name_ar"] });

export const traineeUpdateSchema = z
  .object({
    id: uuid,
    full_name_ar: optionalText(120),
    full_name_en: optionalText(120),
    phone: optionalPhone,
  })
  .refine((v) => v.full_name_ar || v.full_name_en, { message: "required", path: ["full_name_ar"] });

export const enrollSchema = z.object({
  user_id: uuid,
  group_id: uuid,
  request_id: optionalUuid,
  note: optionalText(2000),
});

export const decideEnrollmentSchema = z.object({
  id: uuid,
  decision: z.enum(["confirmed", "cancelled"], { error: "invalid" }),
  note: optionalText(2000),
});

export const handleRequestSchema = z.object({
  id: uuid,
  status: z.enum(REQUEST_DECISIONS, { error: "invalid" }),
  note: optionalText(2000),
});

export const registrarPaymentSchema = z.object({
  enrollment_id: uuid,
  amount_lyd: optionalNumber(0.01, 10_000_000).refine((v) => v !== null, "required"),
  method: z.enum(PAY_METHODS, { error: "invalid" }),
  paid_on: optionalDate.refine((v) => v !== null, "required"),
  reference: optionalText(120),
  note: optionalText(1000),
});

/** An equal-installment plan: how many, the first due date and the days between installments. */
export const installmentPlanSchema = z.object({
  enrollment_id: uuid,
  count: optionalInt(1, 24).refine((v) => v !== null, "required"),
  first_due: optionalDate.refine((v) => v !== null, "required"),
  interval_days: optionalInt(1, 366).refine((v) => v !== null, "required"),
});

export const directPaymentSchema = z.object({
  user_id: uuid,
  group_id: uuid,
  kind: z.enum(["full", "partial"], { error: "paymentKindRequired" }),
  method: z.enum(PAY_METHODS, { error: "invalid" }),
  amount_lyd: optionalNumber(0.01, 10_000_000).refine((v) => v !== null, "required"),
  paid_on: optionalDate.refine((v) => v !== null, "required"),
  reference: optionalText(120),
  note: optionalText(1000),
});

export const voidReceiptSchema = z.object({
  id: uuid,
  reason: z.string({ error: "required" }).trim().min(5, "tooShort").max(1000, "tooLong"),
});

export const correctPaymentSchema = registrarPaymentSchema.omit({ enrollment_id: true }).extend({
  id: uuid,
  reason: z.string({ error: "required" }).trim().min(5, "tooShort").max(1000, "tooLong"),
});
