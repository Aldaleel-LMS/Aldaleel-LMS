import { describe, expect, it } from "vitest";
import { printOrientation } from "@/lib/admin/print-orientation";

describe("printOrientation", () => {
  it("keeps a narrow report portrait", () => {
    expect(printOrientation([["Name", "Phone"], ["Ali", "0912186622"]])).toBe("portrait");
  });
  it("turns a wide report landscape, counting the longest cell of each column", () => {
    const long = "x".repeat(50);
    expect(printOrientation([[long, "a"], ["a", long]])).toBe("landscape");
  });
});
