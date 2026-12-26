import { describe, expect, it } from "vitest";
import { paymentState } from "@/lib/registration/state";

describe("paymentState", () => {
  it("is paid only when the whole fee was received", () => {
    expect(paymentState(3000, 0)).toBe("waiting");
    expect(paymentState(3000, 1000)).toBe("partly");
    expect(paymentState(3000, 3000)).toBe("paid");
  });
});
