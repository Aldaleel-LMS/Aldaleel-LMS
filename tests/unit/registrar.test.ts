import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { REGISTRAR_NAV_MENUS, REGISTRAR_SECTIONS, ROLE_ORDER } from "@/lib/permissions/sections";
import { homePortal, ROLES } from "@/lib/auth/roles";
import { ROLES as GRANTABLE } from "@/lib/validation/enrollment";
import { registrarPaymentSchema, voidReceiptSchema } from "@/lib/validation/registrar";

const PORTAL = path.join(process.cwd(), "src/app/[locale]/(portal)");

describe("Registration & Payment Officer", () => {
  it("is a role the admin can grant and lands in its own portal", () => {
    expect(ROLES).toContain("registrar");
    expect(GRANTABLE).toContain("registrar");
    expect(ROLE_ORDER).toContain("registrar");
    expect(homePortal(["student", "registrar"])).toBe("/admin/registration");
    expect(homePortal(["admin", "registrar"])).toBe("/admin");
  });

  it("has the sections of the brief, each a real page", () => {
    expect(REGISTRAR_SECTIONS.map((s) => s.key)).toEqual([
      "overview",
      "requests",
      "trainees",
      "enrollments",
      "groups",
      "payments",
      "receipts",
    ]);
    for (const s of REGISTRAR_SECTIONS) {
      expect(existsSync(path.join(PORTAL, s.href, "page.tsx")), s.href).toBe(true);
    }
    for (const keys of Object.values(REGISTRAR_NAV_MENUS)) {
      for (const k of keys) expect(REGISTRAR_SECTIONS.some((s) => s.key === k)).toBe(true);
    }
  });

  it("describes every section and action in both languages", () => {
    for (const m of [ar, en]) {
      const p = m.Permissions as unknown as {
        registrar: Record<string, { name: string; can: string; cannot: string }>;
        actions: Record<string, string>;
        roles: Record<string, { grant: string; portal: string }>;
      };
      expect(p.roles.registrar.grant).toBeTruthy();
      for (const s of REGISTRAR_SECTIONS) {
        expect(p.registrar[s.key]?.name, s.key).toBeTruthy();
        expect(p.registrar[s.key]?.can, s.key).toBeTruthy();
        for (const a of s.actions) expect(p.actions[a.key], a.key).toBeTruthy();
      }
      expect((m.Portal.role as Record<string, string>).registrar).toBeTruthy();
    }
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
