import { describe, expect, it } from "vitest";
import { isFallback, pick } from "@/lib/i18n/pick";
import { articleSchema, courseSchema, priceSchema } from "@/lib/validation/catalog";
import { contactSchema, interestSchema, quotationSchema } from "@/lib/validation/requests";

const id = "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10";
const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));

describe("pick", () => {
  it("reads the visitor's language", () => {
    expect(pick({ title_ar: "مرحبا", title_en: "Hello" }, "title", "ar")).toBe("مرحبا");
    expect(pick({ title_ar: "مرحبا", title_en: "Hello" }, "title", "en")).toBe("Hello");
  });
  it("falls back to the other language and flags it", () => {
    const row = { title_ar: "مرحبا", title_en: "  " };
    expect(pick(row, "title", "en")).toBe("مرحبا");
    expect(isFallback(row, "title", "en")).toBe(true);
    expect(isFallback(row, "title", "ar")).toBe(false);
  });
  it("returns null when neither language has text", () => {
    expect(pick({ title_ar: null, title_en: "" }, "title", "ar")).toBeNull();
  });
});

describe("catalog schemas", () => {
  it("normalises a course and rejects a bad slug, level or status", () => {
    const ok = courseSchema.safeParse({
      slug: "PMP-Prep",
      title_ar: "أ",
      title_en: "A",
      status: "draft",
      level: "",
    });
    expect(ok.success && ok.data).toMatchObject({
      slug: "pmp-prep",
      level: null,
      sort_order: 0,
    });
    expect(ok.success && "program_id" in ok.data).toBe(false);
    const r = courseSchema.safeParse({
      slug: "pmp prep!",
      title_ar: "أ",
      title_en: "A",
      status: "live",
      level: "expert",
    });
    expect(issues(r)).toMatchObject({
      slug: "slug",
      status: "invalid",
      level: "invalid",
    });
  });
  it("requires a price amount and orders the dates", () => {
    expect(issues(priceSchema.safeParse({}))["amount_lyd"]).toBe("required");
    const r = priceSchema.safeParse({
      amount_lyd: "1,500",
      valid_from: "2027-02-01",
      valid_to: "2027-01-01",
    });
    expect(issues(r).valid_to).toBe("dateOrder");
    const ok = priceSchema.safeParse({ amount_lyd: "1,500", is_published: "on" });
    expect(ok.success && ok.data).toMatchObject({
      amount_lyd: 1500,
      is_published: true,
      delivery_option_id: null,
    });
  });
  it("accepts the three article types only", () => {
    const base = { slug: "a", title_ar: "أ", title_en: "A", status: "draft" };
    expect(articleSchema.safeParse({ ...base, type: "news" }).success).toBe(true);
    expect(articleSchema.safeParse({ ...base, type: "blog" }).success).toBe(false);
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

describe("checkbox fields", () => {
  it("treat a missing (unchecked) box as false", () => {
    const r = priceSchema.safeParse({ amount_lyd: "10" });
    expect(r.success && r.data.is_published).toBe(false);
  });
});

describe("enrollment schemas", () => {
  it("validates a group and normalises empty fields", async () => {
    const { groupSchema } = await import("@/lib/validation/enrollment");
    const ok = groupSchema.safeParse({
      course_id: id,
      code: "PMP-2027-01",
      capacity: "20",
      status: "open",
      delivery_mode: "",
    });
    expect(ok.success && ok.data).toMatchObject({ capacity: 20, delivery_mode: null, starts_on: null });
    for (const mode of ["in_person", "live_online", "self_paced", "blended"]) {
      const r = groupSchema.safeParse({
        course_id: id,
        code: "G",
        capacity: "5",
        status: "draft",
        delivery_mode: mode,
      });
      expect(r.success && r.data.delivery_mode).toBe(mode);
    }
    expect(
      groupSchema.safeParse({
        course_id: id,
        code: "G",
        capacity: "5",
        status: "draft",
        delivery_mode: "radio",
      }).success,
    ).toBe(false);
    for (const code of ["MicroSoft -1", "مجموعة 1", "PMP_2027/01"]) {
      expect(groupSchema.safeParse({ course_id: id, code, capacity: "5", status: "draft" }).success).toBe(
        true,
      );
    }
    const bad = groupSchema.safeParse({
      course_id: id,
      code: "  ",
      capacity: "",
      status: "live",
    });
    const dates = groupSchema.safeParse({
      course_id: id,
      code: "G-1",
      capacity: "5",
      status: "draft",
      starts_on: "2027-02-01",
      ends_on: "2027-01-01",
    });
    expect(issues(dates).ends_on).toBe("dateOrder");
    expect(issues(bad)).toMatchObject({
      code: "required",
      capacity: "required",
      status: "invalid",
    });
  });
  it("requires secure meeting links and ordered session times", async () => {
    const { sessionSchema } = await import("@/lib/validation/enrollment");
    const r = sessionSchema.safeParse({
      group_id: id,
      starts_at: "2027-01-10T10:00",
      ends_at: "2027-01-10T09:00",
      meeting_url: "http://x.y",
    });
    expect(issues(r)).toMatchObject({ meeting_url: "https", ends_at: "dateOrder" });
  });
  it("reads datetime-local values as Libya time", async () => {
    const { libyaLocalToIso } = await import("@/lib/validation/enrollment");
    expect(libyaLocalToIso("2027-01-10T09:00")).toBe("2027-01-10T07:00:00.000Z");
  });
  it("requires a reference and positive amount for a reported transfer", async () => {
    const { transferSchema } = await import("@/lib/validation/enrollment");
    const r = transferSchema.safeParse({ enrollment_id: id, amount_lyd: "0", reference: " " });
    expect(issues(r)).toMatchObject({ amount_lyd: "number", reference: "required" });
  });
});
