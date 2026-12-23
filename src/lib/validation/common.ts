import { z } from "zod";

// Error messages are translation keys under "Forms.errors".
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .optional()
    .transform((v) => (v ? v : null));

export const requiredText = (max: number, min = 1) =>
  z
    .string({ error: "required" })
    .trim()
    .min(min, min > 1 ? "tooShort" : "required")
    .max(max, "tooLong");

export const email = z
  .string({ error: "required" })
  .trim()
  .toLowerCase()
  .min(1, "required")
  .max(254, "email")
  .email("email");

export const optionalPhone = z
  .string()
  .optional()
  .transform((v) => (v ?? "").replace(/[‎‏\-()]/g, "").trim())
  .refine((v) => v === "" || /^\+?[0-9 ]{7,20}$/.test(v), "phone")
  .transform((v) => (v === "" ? null : v));

export const uuid = z.uuid("invalid");

export const locale = z.enum(["ar", "en"]).catch("ar");

const optionalNumber = (min: number, max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? Number(v.trim().replace(/,/g, "")) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= min && v <= max), "number");

export const optionalInt = (min: number, max: number) =>
  optionalNumber(min, max).refine((v) => v === null || Number.isInteger(v), "number");
