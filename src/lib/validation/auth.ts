import { z } from "zod";

// Messages are translation keys under "Auth.errors"; the UI translates them.
const email = z.string().trim().toLowerCase().min(1, "required").max(254, "email").email("email");

const newPassword = z
  .string()
  .min(8, "passwordShort")
  .max(72, "passwordLong")
  .refine((v) => /\p{L}/u.test(v) && /\d/.test(v), "passwordWeak");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "required").max(72, "passwordLong"),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "nameShort").max(120, "nameLong"),
  email,
  password: newPassword,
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

/** Arabic-script names go to full_name_ar, everything else to full_name_en. */
export function splitName(fullName: string): { full_name_ar?: string; full_name_en?: string } {
  return /[؀-ۿ]/.test(fullName) ? { full_name_ar: fullName } : { full_name_en: fullName };
}
