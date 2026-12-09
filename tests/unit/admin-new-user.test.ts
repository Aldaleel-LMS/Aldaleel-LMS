import { describe, expect, it } from "vitest";
import { samePhone, validateNewUser } from "../../supabase/functions/_shared/new-user";

const today = new Date("2026-12-09T10:00:00Z");
const base = { full_name_ar: "أحمد علي", email: "Ahmed@Example.com", role: "trainer" };

describe("validateNewUser", () => {
  it("accepts a minimal user and normalises it", () => {
    const r = validateNewUser({ ...base, full_name_ar: "  أحمد   علي " }, today);
    expect(r).toEqual({
      ok: true,
      value: { full_name_ar: "أحمد علي", full_name_en: null, phone: null, email: "ahmed@example.com", role: "trainer", joined_on: null },
    });
  });

  it("converts Arabic-Indic digits and dashes in the phone", () => {
    const r = validateNewUser({ ...base, phone: "٠٩١-٢٣٤-٥٦٧٨" }, today);
    expect(r.ok && r.value.phone).toBe("0912345678");
  });

  it("reports each bad field with a translation key", () => {
    const r = validateNewUser({ full_name_ar: "", email: "nope", role: "owner", phone: "12", joined_on: "2027-01-01" }, today);
    expect(r).toEqual({
      ok: false,
      fieldErrors: { full_name_ar: "required", email: "email", role: "invalid", phone: "phone", joined_on: "futureDate" },
    });
  });

  it("rejects impossible dates and accepts past ones", () => {
    expect(validateNewUser({ ...base, joined_on: "2026-02-30" }, today).ok).toBe(false);
    const r = validateNewUser({ ...base, joined_on: "2025-03-01" }, today);
    expect(r.ok && r.value.joined_on).toBe("2025-03-01");
  });
});

describe("samePhone", () => {
  it("matches the same line written differently", () => {
    expect(samePhone("091 234 5678", "0912345678")).toBe(true);
    expect(samePhone("+218912345678", "0912345678")).toBe(true);
    expect(samePhone("0912345678", "0922345678")).toBe(false);
    expect(samePhone(null, "0912345678")).toBe(false);
  });
});
