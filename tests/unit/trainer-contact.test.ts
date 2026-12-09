import { describe, expect, it } from "vitest";
import { trainerContactSchema } from "@/lib/validation/trainers";

describe("trainerContactSchema", () => {
  it("accepts empty phone and email as null", () => {
    expect(trainerContactSchema.parse({ phone: "", email: "" })).toEqual({ phone: null, email: null });
    expect(trainerContactSchema.parse({})).toEqual({ phone: null, email: null });
  });

  it("keeps a valid phone and lowercases the email", () => {
    expect(trainerContactSchema.parse({ phone: "+218 91-123-4567", email: " Trainer@Example.COM " })).toEqual(
      {
        phone: "+218 911234567",
        email: "trainer@example.com",
      },
    );
  });

  it("rejects a bad phone or email with the form error keys", () => {
    const r = trainerContactSchema.safeParse({ phone: "abc", email: "not-an-email" });
    expect(r.success).toBe(false);
    const keys = Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path[0], i.message]));
    expect(keys).toEqual({ phone: "phone", email: "email" });
  });
});
