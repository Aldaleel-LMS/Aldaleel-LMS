import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { homePortal, ROLES } from "@/lib/auth/roles";
import { ROLES as GRANTABLE } from "@/lib/validation/enrollment";
import { registrarPaymentSchema, voidReceiptSchema } from "@/lib/validation/registrar";

describe("Registration & Payment Officer", () => {
  it("is a role the admin can grant and lands in its own portal", () => {
    expect(ROLES).toContain("registrar");
    expect(GRANTABLE).toContain("registrar");
    expect(homePortal(["student", "registrar"])).toBe("/admin/registration");
    expect(homePortal(["admin", "registrar"])).toBe("/admin");
  });

  it("is named in both languages", () => {
    for (const m of [ar, en]) expect((m.Portal.role as Record<string, string>).registrar).toBeTruthy();
  });

  it("validates a payment before it reaches the database", () => {
    const ok = registrarPaymentSchema.safeParse({
      enrollment_id: "11111111-1111-4111-8111-111111111111",
      amount_lyd: "400",
      method: "cash",
      paid_on: "2026-12-11",
    });
    expect(ok.success).toBe(true);
    expect(
      registrarPaymentSchema.safeParse({
        enrollment_id: "11111111-1111-4111-8111-111111111111",
        amount_lyd: "400",
        method: "online",
        paid_on: "2026-12-11",
      }).success,
    ).toBe(false);
    expect(
      registrarPaymentSchema.safeParse({
        enrollment_id: "11111111-1111-4111-8111-111111111111",
        amount_lyd: "",
        method: "cash",
        paid_on: "",
      }).success,
    ).toBe(false);
  });

  it("asks for a real reason before a receipt is voided", () => {
    expect(
      voidReceiptSchema.safeParse({ id: "11111111-1111-4111-8111-111111111111", reason: "x" }).success,
    ).toBe(false);
    expect(
      voidReceiptSchema.safeParse({ id: "11111111-1111-4111-8111-111111111111", reason: "Transfer bounced" })
        .success,
    ).toBe(true);
  });
});
