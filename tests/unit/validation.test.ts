import { describe, expect, it } from "vitest";
import { fieldErrors, loginSchema, registerSchema, resetSchema } from "@/lib/validation/auth";
import { profileSchema } from "@/lib/validation/profile";

const place = { phone: "+218 91 0000000", country: "Libya", city: "Tripoli" };

describe("registerSchema", () => {
  it("accepts a valid sign-up and normalises the email", () => {
    const r = registerSchema.parse({ ...place, fullName: " Ahmed Ali ", email: " A@B.LY ", password: "abcd1234" });
    expect(r).toEqual({ ...place, fullName: "Ahmed Ali", email: "a@b.ly", password: "abcd1234" });
  });
  it("returns translation keys per field", () => {
    const r = registerSchema.safeParse({ ...place, phone: "abc", fullName: "a", email: "x", password: "short" });
    expect(r.success).toBe(false);
    if (!r.success)
      expect(fieldErrors(r.error)).toEqual({
        fullName: "nameShort",
        email: "email",
        password: "passwordShort",
        phone: "phoneInvalid",
      });
  });
  it("requires a letter and a digit, Arabic letters included", () => {
    expect(registerSchema.safeParse({ ...place, fullName: "Ali", email: "a@b.ly", password: "12345678" }).success).toBe(
      false,
    );
    expect(registerSchema.safeParse({ ...place, fullName: "Ali", email: "a@b.ly", password: "كلمةسر12" }).success).toBe(
      true,
    );
  });
  it("ignores extra fields such as a role", () => {
    const r = registerSchema.parse({ ...place, fullName: "Ali", email: "a@b.ly", password: "abcd1234", role: "admin" });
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

describe("englishName", () => {
  it("takes English letters only", () => {
    const name = (fullName: string) => registerSchema.safeParse({ ...place, fullName, email: "a@b.ly", password: "abcd1234" }).success;
    expect(name("Ali O'Neil-Zain")).toBe(true);
    expect(name("محمد")).toBe(false);
    expect(name("Ali 2")).toBe(false);
  });
});

describe("profileSchema", () => {
  it("turns empty strings into null and strips phone punctuation", () => {
    expect(
      profileSchema.parse({
        full_name: " Ali ",
        phone: "+218 (91) 234-5678",
        locale: "en",
      }),
    ).toEqual({
      full_name: "Ali",
      phone: "+218 91 2345678",
      locale: "en",
    });
  });
  it("rejects bad phones and locales", () => {
    expect(
      profileSchema.safeParse({ full_name: "Ali", phone: "abc", locale: "ar" }).success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ full_name: "Ali", phone: "", locale: "fr" }).success,
    ).toBe(false);
  });
});
