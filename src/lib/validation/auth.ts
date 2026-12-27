import { z } from "zod";

// Messages are translation keys under "Auth.errors"; the UI translates them.
const email = z.string().trim().toLowerCase().min(1, "required").max(254, "email").email("email");

/** A person's name is written in English letters only, on every screen that asks for it. */
export const englishName = z
  .string()
  .trim()
  .min(2, "nameShort")
  .max(120, "nameLong")
  .regex(/^[\p{Script=Latin}\p{M}\s.'’-]+$/u, "nameLatin");

const newPassword = z
  .string()
  .min(8, "passwordShort")
  .max(72, "passwordLong")
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "passwordWeak");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "required").max(72, "passwordLong"),
});

/** A town or country, as typed. */
const place = z.string().trim().min(1, "required").max(80, "placeLong");

export const registerSchema = z.object({
  fullName: englishName,
  email,
  password: newPassword,
  phone: z
    .string()
    .trim()
    .min(1, "required")
    .regex(/^\+?[0-9 ]{7,20}$/, "phoneInvalid"),
  country: place,
  city: place,
});

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password: newPassword, confirm: z.string().min(1, "required") })
  .refine((v) => v.password === v.confirm, { message: "passwordMismatch", path: ["confirm"] });

export type FieldErrors = Record<string, string>;

/** First error key per field, ready for the form to translate. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
