import { z } from "zod";
import { checkbox, email, optionalText, requiredText, uuid } from "./common";

export const ORG_TYPES = ["government", "private", "bank", "company"] as const;
export const ORG_STATUSES = ["active", "inactive"] as const;

export const organizationSchema = z.object({
  name_ar: requiredText(200),
  name_en: requiredText(200),
  type: z.enum(ORG_TYPES, { error: "invalid" }),
  contact_email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || email.safeParse(v).success, "email"),
  status: z.enum(ORG_STATUSES, { error: "invalid" }),
});

export const memberSchema = z.object({
  organization_id: uuid,
  employee_name: requiredText(200),
  employee_email: email,
  employee_no: optionalText(60),
  is_manager: checkbox,
});

export const memberUpdateSchema = z.object({
  id: uuid,
  employee_name: requiredText(200),
  employee_no: optionalText(60),
  is_manager: checkbox,
});

export const importSchema = z.object({
  organization_id: uuid,
  rows: requiredText(200_000),
});
