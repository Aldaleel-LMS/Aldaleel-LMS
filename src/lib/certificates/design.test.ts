import { describe, expect, it } from "vitest";
import { bodyText, certificateDate, mergeDesign } from "./design";

describe("certificate design", () => {
  it("keeps the default for anything left empty", () => {
    const d = mergeDesign("PMP", { title: "", inner: "#000000", second: { name: "ENG.X" } });
    expect(d.title).toBe("CERTIFICATE OF COMPLETION");
    expect(d.inner).toBe("#000000");
    expect(d.second).toEqual({ name: "ENG.X", role: "INSTRUCTOR", signature: "" });
  });

  it("writes the sentence with and without hours", () => {
    const template = mergeDesign("PMP", {}).body;
    expect(bodyText(template, 35, "PMP")).toBe("Has earned 35 contact hours by completing the PMP");
    expect(bodyText(template, null, "PMP")).toBe("Has completed the PMP");
  });

  it("writes the date like the company's certificate", () => {
    expect(certificateDate("2025-02-15T10:00:00Z")).toBe("15th Feb. 2025");
    expect(certificateDate("2025-02-22T10:00:00Z")).toBe("22nd Feb. 2025");
  });
});
