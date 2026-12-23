import { describe, expect, it } from "vitest";
import { pick } from "@/lib/i18n/pick";
import { contactSchema, interestSchema, quotationSchema } from "@/lib/validation/requests";

const id = "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10";
const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));

describe("pick", () => {
  it("reads the visitor's language", () => {
    expect(pick({ title_ar: "مرحبا", title_en: "Hello" }, "title", "ar")).toBe("مرحبا");
    expect(pick({ title_ar: "مرحبا", title_en: "Hello" }, "title", "en")).toBe("Hello");
  });
  it("returns null when neither language has text", () => {
    expect(pick({ title_ar: null, title_en: "" }, "title", "ar")).toBeNull();
  });
});

describe("request schemas", () => {
  const contact = { name: "Ali", email: " Ali@Example.COM ", message: "I would like to know more." };
  it("normalises a contact request", () => {
    const r = contactSchema.safeParse({ ...contact, phone: "+218 91-123-4567", locale: "fr" });
    expect(r.success && r.data).toMatchObject({
      email: "ali@example.com",
      phone: "+218 911234567",
      locale: "ar",
      subject: null,
    });
  });
  it("rejects short messages, bad emails and a filled honeypot", () => {
    const r = contactSchema.safeParse({ name: "A", email: "nope", message: "hi", website: "http://spam" });
    expect(issues(r)).toMatchObject({
      name: "tooShort",
      email: "email",
      message: "tooShort",
      website: "spam",
    });
  });
  it("checks interest and quotation fields", () => {
    expect(interestSchema.safeParse({ ...contact, course_id: id, preferred_mode: "" }).success).toBe(true);
    expect(
      issues(interestSchema.safeParse({ ...contact, course_id: id, preferred_mode: "radio" })).preferred_mode,
    ).toBeDefined();
    const q = quotationSchema.safeParse({
      organization_name: "Org",
      contact_name: "Ali",
      email: "a@b.ly",
      participants_count: "0",
    });
    expect(issues(q).participants_count).toBe("number");
  });
});
