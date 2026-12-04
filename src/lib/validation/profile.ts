import { z } from "zod";

const optionalName = z
  .string()
  .trim()
  .max(120, "nameLong")
  .transform((v) => (v === "" ? null : v));

export const profileSchema = z.object({
  full_name_ar: optionalName,
  full_name_en: optionalName,
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[‎‏\-()]/g, ""))
    .refine((v) => v === "" || /^\+?[0-9 ]{7,20}$/.test(v), "phone")
    .transform((v) => (v === "" ? null : v)),
  locale: z.enum(["ar", "en"]),
});
