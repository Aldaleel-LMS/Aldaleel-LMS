import { describe, expect, it } from "vitest";
import { listedType } from "@/lib/admin/user-types";

describe("listedType", () => {
  it("shows a student without a live course registration as registered", () => {
    expect(listedType(["student"], [])).toBe("registered");
    expect(listedType([], [])).toBe("registered");
    expect(listedType(["student"], ["confirmed"])).toBe("student");
    expect(listedType(["student"], ["completed", "confirmed"])).toBe("student");
    expect(listedType(["student"], ["cancelled"])).toBe("registered");
  });
  it("shows a student who finished, with nothing active, as alumni", () => {
    expect(listedType(["student"], ["completed"])).toBe("alumni");
    expect(listedType(["student"], ["cancelled", "completed"])).toBe("alumni");
  });
  it("leaves admins and trainers as they are", () => {
    expect(listedType(["admin"], [])).toBe("admin");
    expect(listedType(["trainer", "student"], ["cancelled"])).toBe("trainer");
  });
});
