import { z } from "zod";
import {
  checkbox,
  optionalDate,
  optionalInt,
  optionalNumber,
  optionalText,
  optionalUuid,
  requiredText,
  slug,
  status,
  uuid,
} from "./common";

export const DELIVERY_MODES = ["in_person", "live_online", "self_paced", "blended"] as const;
export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export const LESSON_TYPES = ["video", "text", "file", "link"] as const;
export const ARTICLE_TYPES = ["article", "news", "knowledge"] as const;

export const categorySchema = z.object({
  slug,
  name_ar: requiredText(120),
  name_en: requiredText(120),
  sort_order: optionalInt(-1000, 1000).transform((v) => v ?? 0),
});

export const certificationSchema = z.object({
  code: z.string().min(1),
  name_ar: requiredText(160),
  name_en: requiredText(160),
  description_ar: optionalText(4000),
  description_en: optionalText(4000),
  is_active: checkbox,
});

export const programSchema = z.object({
  slug,
  title_ar: requiredText(200),
  title_en: requiredText(200),
  category_id: optionalUuid,
  certification_code: z
    .string()
    .optional()
    .transform((v) => (v ? v : null)),
  summary_ar: optionalText(2000),
  summary_en: optionalText(2000),
  audience_ar: optionalText(2000),
  audience_en: optionalText(2000),
  level: z
    .enum(LEVELS)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? v : null)),
  status,
  sort_order: optionalInt(-1000, 1000).transform((v) => v ?? 0),
});

export const courseSchema = z.object({
  program_id: uuid,
  slug,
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
  sort_order: optionalInt(-1000, 1000).transform((v) => v ?? 0),
});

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

export const moduleSchema = z.object({
  title_ar: requiredText(200),
  title_en: requiredText(200),
  sort_order: optionalInt(0, 1000).transform((v) => v ?? 0),
});

export const lessonSchema = z.object({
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
});

export const resourceSchema = z.object({
  lesson_id: uuid,
  title_ar: requiredText(200),
  title_en: requiredText(200),
  url: requiredText(1000).refine((v) => /^https:\/\/[^\s]+$/.test(v), "https"),
  sort_order: optionalInt(0, 1000).transform((v) => v ?? 0),
});

export const articleSchema = z.object({
  slug: slug.max(120, "tooLong"),
  type: z.enum(ARTICLE_TYPES, { error: "invalid" }),
  title_ar: requiredText(200),
  title_en: requiredText(200),
  excerpt_ar: optionalText(1000),
  excerpt_en: optionalText(1000),
  body_ar: optionalText(100000),
  body_en: optionalText(100000),
  status,
});
