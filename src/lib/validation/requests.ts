import { z } from "zod";
import { email, locale, optionalInt, optionalPhone, optionalText, requiredText, uuid } from "./common";
import { DELIVERY_MODES } from "./catalog";
import { COURSE_DEFINITIONS } from "@/lib/admin/course-definitions";

const honeypot = z.string().max(0, "spam").optional();

export const contactSchema = z.object({
  name: requiredText(120, 2),
  email,
  phone: optionalPhone,
  subject: optionalText(200),
  message: requiredText(5000, 10),
  locale,
  website: honeypot,
});

export const interestSchema = z.object({
  course_id: uuid,
  name: requiredText(120, 2),
  email,
  phone: optionalPhone,
  preferred_mode: z
    .enum(DELIVERY_MODES)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? v : null)),
  message: optionalText(2000),
  locale,
  website: honeypot,
});

const COURSE_SLUGS = COURSE_DEFINITIONS.map((d) => d.slug) as [string, ...string[]];

export const courseInterestSchema = z.object({
  name: requiredText(120, 2),
  email,
  phone: optionalPhone.refine((v) => v !== null, "required"),
  course: z.enum(COURSE_SLUGS, { error: "required" }),
  preferred_mode: z.enum(DELIVERY_MODES).or(z.literal("")).optional(),
  consent: z.literal("on", { error: "required" }),
  locale,
  website: honeypot,
});

export const quotationSchema = z.object({
  organization_name: requiredText(200, 2),
  contact_name: requiredText(120, 2),
  email,
  phone: optionalPhone,
  participants_count: optionalInt(1, 10000),
  course_ids: z.array(uuid).max(20).default([]),
  message: optionalText(5000),
  locale,
  website: honeypot,
});

export const REQUEST_STATUSES = {
  contact: ["new", "in_progress", "closed"],
  interest: ["new", "in_progress", "closed"],
  registration: ["new", "contacted", "converted", "closed"],
  quotation: ["new", "quoted", "won", "lost", "closed"],
} as const;

export const handleRequestSchema = z.object({
  kind: z.enum(["contact", "interest", "registration", "quotation"]),
  id: uuid,
  status: z.string(),
  staff_note: optionalText(2000),
  quoted_amount_lyd: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? Number(v) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0), "number"),
});
