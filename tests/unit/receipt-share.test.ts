import { describe, expect, it } from "vitest";
import { mailtoLink, receiptKind, receiptUrl, whatsappLink, whatsappNumber } from "@/lib/registrar/share";
import { directPaymentSchema } from "@/lib/validation/registrar";

describe("sending a receipt", () => {
  it("links to the public receipt page", () => {
    expect(receiptUrl("https://x.github.io/Site/", "ar", "abc123")).toBe(
      "https://x.github.io/Site/ar/verify/receipt/?code=abc123",
    );
  });

  it("is full only when nothing is left to pay", () => {
    expect(receiptKind(0)).toBe("full");
    expect(receiptKind("0.00")).toBe("full");
    expect(receiptKind(250)).toBe("partial");
    expect(receiptKind(null)).toBe("partial");
  });

  it("writes Libyan and international numbers as WhatsApp wants them", () => {
    for (const p of ["091 234 5678", "912345678", "+218 91 234 5678", "00218912345678", "218912345678"]) {
      expect(whatsappNumber(p)).toBe("218912345678");
    }
    expect(whatsappNumber("+44 7700 900123")).toBe("447700900123");
    expect(whatsappNumber("021 1234")).toBeNull();
    expect(whatsappNumber(null)).toBeNull();
  });

  it("encodes the message", () => {
    expect(whatsappLink("0912345678", "a b&c")).toBe("https://wa.me/218912345678?text=a%20b%26c");
    expect(whatsappLink(null, "x")).toBe("https://wa.me/?text=x");
    expect(mailtoLink("t@example.com", "s 1", "line\nnext")).toBe(
      "mailto:t@example.com?subject=s%201&body=line%0Anext",
    );
  });
});

describe("direct payment form", () => {
  const base = {
    user_id: "11111111-1111-4111-8111-111111111111",
    group_id: "22222222-2222-4222-8222-222222222222",
    amount_lyd: "300",
    paid_on: "2026-12-15",
    method: "cheque",
  };

  it("needs a payment type", () => {
    expect(directPaymentSchema.safeParse({ ...base, kind: "partial" }).success).toBe(true);
    const missing = directPaymentSchema.safeParse({ ...base, kind: "" });
    expect(missing.error?.issues[0]?.message).toBe("paymentKindRequired");
  });
});
