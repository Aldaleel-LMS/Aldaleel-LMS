import { z } from "zod";
import { optionalText } from "./common";

const photo = optionalText(500).refine((v) => !v || /^https:\/\/\S+$/.test(v), "invalid");

export const trainerSchema = z.object({
  name_ar: z.string({ error: "required" }).trim().min(1, "required").max(120, "tooLong"),
  name_en: optionalText(120),
  title_ar: optionalText(200),
  title_en: optionalText(200),
  certifications_ar: optionalText(2000),
  certifications_en: optionalText(2000),
  qualifications_ar: optionalText(2000),
  qualifications_en: optionalText(2000),
  experience_ar: optionalText(2000),
  experience_en: optionalText(2000),
  expertise_ar: optionalText(2000),
  expertise_en: optionalText(2000),
  photo_url: photo,
  is_published: z
    .literal("on")
    .optional()
    .transform((v) => v === "on"),
  sort_order: z.coerce.number().int("invalid").min(0, "invalid").max(999, "invalid"),
});
