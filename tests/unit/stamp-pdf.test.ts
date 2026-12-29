import { describe, expect, it } from "vitest";
import { PDFDocument, degrees } from "pdf-lib";
import { stampPdf } from "@/lib/learning/stamp-pdf";

const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);

describe("stampPdf", () => {
  it("keeps every page, including turned ones, and grows the file", async () => {
    const doc = await PDFDocument.create();
    for (const angle of [0, 90, 180, 270]) doc.addPage([400, 600]).setRotation(degrees(angle));
    const source = await doc.save();
    const stamped = await stampPdf(source, PNG);
    expect((await PDFDocument.load(stamped)).getPageCount()).toBe(4);
    expect(stamped.length).toBeGreaterThan(source.length);
  });

  it("refuses something that is not a PDF", async () => {
    await expect(stampPdf(new TextEncoder().encode("nonsense"), PNG)).rejects.toThrow();
  });
});
