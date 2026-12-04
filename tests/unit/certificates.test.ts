import { describe, expect, it } from "vitest";
import { formatCode, isCodeShape, normalizeCode, verifyUrl } from "@/lib/certificates/code";
import { issueSchema, revokeSchema } from "@/lib/validation/certificates";

const E = "11111111-1111-4111-8111-111111111111";

describe("verification codes", () => {
  it("normalises case, spaces and dashes", () => {
    expect(normalizeCode(" abcd-efgh jkLM-npqr ")).toBe("ABCDEFGHJKLMNPQR");
  });
  it("accepts only 16 characters from the unambiguous alphabet", () => {
    expect(isCodeShape("ABCD-EFGH-JKLM-NPQR")).toBe(true);
    expect(isCodeShape("ABCD-EFGH-JKLM-NPQ")).toBe(false);
    expect(isCodeShape("ABCD-EFGH-JKLM-NPQ0")).toBe(false); // zero is excluded
    expect(isCodeShape("ABCD-EFGH-JKLM-NPQI")).toBe(false); // I is excluded
    expect(isCodeShape("<script>alert(1)</script>")).toBe(false);
  });
  it("prints in groups of four", () => {
    expect(formatCode("ABCDEFGHJKLMNPQR")).toBe("ABCD-EFGH-JKLM-NPQR");
  });
  it("builds the verification link for the QR code", () => {
    expect(verifyUrl("https://example.org/", "ar", "abcd-efgh-jklm-npqr")).toBe(
      "https://example.org/ar/verify/result/?code=ABCDEFGHJKLMNPQR",
    );
  });
});

describe("issue and revoke schemas", () => {
  it("accepts the two certificate types only", () => {
    expect(issueSchema.safeParse({ enrollment_id: E, type: "completion" }).success).toBe(true);
    expect(issueSchema.safeParse({ enrollment_id: E, type: "attendance" }).success).toBe(true);
    expect(issueSchema.safeParse({ enrollment_id: E, type: "pmp" }).success).toBe(false);
    expect(issueSchema.safeParse({ enrollment_id: "x", type: "completion" }).success).toBe(false);
  });
  it("treats empty names as not given and limits their length", () => {
    expect(
      issueSchema.parse({ enrollment_id: E, type: "completion", holder_name_ar: " " }).holder_name_ar,
    ).toBeNull();
    expect(
      issueSchema.safeParse({ enrollment_id: E, type: "completion", holder_name_en: "x".repeat(121) })
        .success,
    ).toBe(false);
  });
  it("requires a reason to revoke", () => {
    expect(revokeSchema.safeParse({ id: E, reason: "  " }).success).toBe(false);
    expect(revokeSchema.safeParse({ id: E, reason: "Issued by mistake" }).success).toBe(true);
  });
});
