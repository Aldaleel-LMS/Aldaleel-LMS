import { z } from "zod";
import { englishName } from "./auth";

export const profileSchema = z.object({
  full_name: englishName,
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[‎‏\-()]/g, ""))
    .refine((v) => v === "" || /^\+?[0-9 ]{7,20}$/.test(v), "phone")
    .transform((v) => (v === "" ? null : v)),
  locale: z.enum(["ar", "en"]),
});
