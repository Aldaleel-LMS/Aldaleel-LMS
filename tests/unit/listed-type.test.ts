import { describe, expect, it } from "vitest";
import { listedType } from "@/lib/admin/user-types";

describe("listedType", () => {
  it("shows a student without a course as registered", () => {
    expect(listedType(["student"], 0)).toBe("registered");
    expect(listedType([], 0)).toBe("registered");
    expect(listedType(["student"], 1)).toBe("student");
  });
  it("leaves admins and trainers as they are", () => {
    expect(listedType(["admin"], 0)).toBe("admin");
    expect(listedType(["trainer", "student"], 0)).toBe("trainer");
  });
});
