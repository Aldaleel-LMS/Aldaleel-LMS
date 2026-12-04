import { describe, expect, it } from "vitest";
import { fieldErrors, loginSchema, registerSchema, resetSchema, splitName } from "@/lib/validation/auth";
import { profileSchema } from "@/lib/validation/profile";

describe("registerSchema", () => {
  it("accepts a valid sign-up and normalises the email", () => {
    const r = registerSchema.parse({ fullName: " أحمد علي ", email: " A@B.LY ", password: "abcd1234" });
    expect(r).toEqual({ fullName: "أحمد علي", email: "a@b.ly", password: "abcd1234" });
  });
  it("returns translation keys per field", () => {
    const r = registerSchema.safeParse({ fullName: "a", email: "x", password: "short" });
    expect(r.success).toBe(false);
    if (!r.success)
      expect(fieldErrors(r.error)).toEqual({
        fullName: "nameShort",
        email: "email",
        password: "passwordShort",
      });
  });
  it("requires a letter and a digit, Arabic letters included", () => {
    expect(registerSchema.safeParse({ fullName: "Ali", email: "a@b.ly", password: "12345678" }).success).toBe(
      false,
    );
    expect(registerSchema.safeParse({ fullName: "Ali", email: "a@b.ly", password: "كلمةسر12" }).success).toBe(
      true,
    );
  });
  it("ignores extra fields such as a role", () => {
    const r = registerSchema.parse({ fullName: "Ali", email: "a@b.ly", password: "abcd1234", role: "admin" });
    expect(r).not.toHaveProperty("role");
  });
});

describe("loginSchema and resetSchema", () => {
  it("requires both login fields", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
  });
  it("flags mismatched passwords on the confirm field", () => {
    const r = resetSchema.safeParse({ password: "abcd1234", confirm: "abcd12345" });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error)).toEqual({ confirm: "passwordMismatch" });
  });
});

describe("splitName", () => {
  it("routes Arabic names to full_name_ar and Latin names to full_name_en", () => {
    expect(splitName("محمد")).toEqual({ full_name_ar: "محمد" });
    expect(splitName("Mohamed")).toEqual({ full_name_en: "Mohamed" });
  });
});

describe("profileSchema", () => {
  it("turns empty strings into null and strips phone punctuation", () => {
    expect(
      profileSchema.parse({
        full_name_ar: "",
        full_name_en: " Ali ",
        phone: "+218 (91) 234-5678",
        locale: "en",
      }),
    ).toEqual({
      full_name_ar: null,
      full_name_en: "Ali",
      phone: "+218 91 2345678",
      locale: "en",
    });
  });
  it("rejects bad phones and locales", () => {
    expect(
      profileSchema.safeParse({ full_name_ar: "", full_name_en: "", phone: "abc", locale: "ar" }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ full_name_ar: "", full_name_en: "", phone: "", locale: "fr" }).success,
    ).toBe(false);
  });
});
