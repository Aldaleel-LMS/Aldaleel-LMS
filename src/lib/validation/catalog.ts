import { z } from "zod";
import {
  checkbox,
  optionalDate,
  optionalInt,
  optionalNumber,
  optionalText,
  optionalUuid,
  requiredText,
  status,
  uuid,
} from "./common";

export const DELIVERY_MODES = ["in_person", "live_online", "self_paced", "blended"] as const;
export type DeliveryMode = (typeof DELIVERY_MODES)[number];
export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export const LESSON_TYPES = ["video", "text", "file", "link"] as const;

const optionalLevel = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || (LEVELS as readonly string[]).includes(v), "invalid");

/** One title is enough: the other language takes the same text until someone translates it. */
export function sameTitle(input: unknown) {
  const raw = (input ?? {}) as Record<string, unknown>;
  const ar = typeof raw.title_ar === "string" ? raw.title_ar.trim() : "";
  const en = typeof raw.title_en === "string" ? raw.title_en.trim() : "";
  return { ...raw, title_ar: ar || en, title_en: en || ar };
}

export const courseSchema = z.preprocess(sameTitle, z.object({
  trainer_id: optionalUuid,
  access_days: optionalInt(1, 3650),
  level: optionalLevel,
  audience_ar: optionalText(2000),
  audience_en: optionalText(2000),
  title_ar: requiredText(200),
  title_en: requiredText(200),
  description_ar: optionalText(8000),
  description_en: optionalText(8000),
  objectives_ar: optionalText(8000),
  objectives_en: optionalText(8000),
  prerequisites_ar: optionalText(4000),
  prerequisites_en: optionalText(4000),
  duration_hours: optionalNumber(0.5, 2000),
  status,
  /** The prefix of trainee numbers. Left out when empty: the database derives one. */
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{2,6})?$/, "courseCode")
    .optional()
    .transform((v) => v || undefined),
}));

export const deliveryModesSchema = z.object({
  modes: z.array(z.enum(DELIVERY_MODES)).default([]),
});

export const priceSchema = z
  .object({
    amount_lyd: optionalNumber(0, 10_000_000).refine((v) => v !== null, "required"),
    delivery_option_id: optionalUuid,
    valid_from: optionalDate,
    valid_to: optionalDate,
    is_published: checkbox,
  })
  .refine((v) => !v.valid_from || !v.valid_to || v.valid_to >= v.valid_from, {
    message: "dateOrder",
    path: ["valid_to"],
  });

export const moduleSchema = z.preprocess(sameTitle, z.object({
    title_ar: requiredText(200),
    title_en: requiredText(200),
    sort_order: optionalInt(0, 1000).transform((v) => v ?? 0),
  }),
);

/** A lesson has one name, shown in both languages. */
export const lessonSchema = z.preprocess(
  (input) => {
    const raw = { ...(input as Record<string, unknown>) };
    return { ...raw, title_en: raw.title_ar };
  },
  z.object({
    module_id: uuid,
    title_ar: requiredText(200),
    title_en: requiredText(200),
    type: z.enum(LESSON_TYPES, { error: "invalid" }),
    body_ar: optionalText(50000),
    body_en: optionalText(50000),
    video_ref: optionalText(500),
    duration_min: optionalInt(1, 1000),
    is_free_preview: checkbox,
    sort_order: optionalInt(0, 1000).transform((v) => v ?? 0),
  }),
);
