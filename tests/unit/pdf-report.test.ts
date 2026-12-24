import { describe, expect, it } from "vitest";
import { pdfFromJpegs } from "@/lib/admin/pdf-report";

describe("pdfFromJpegs", () => {
  it("writes one page per picture, with offsets that point at the objects", () => {
    const page = { jpeg: new Uint8Array([255, 216, 255, 217]), pixels: [2, 2] as [number, number] };
    const pdf = new TextDecoder("latin1").decode(pdfFromJpegs([page, page], [842, 595]));
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("/Count 2");
    expect(pdf.match(/\/MediaBox \[0 0 842 595\]/g)).toHaveLength(2);
    const offsets = [...pdf.matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
    offsets.forEach((offset, i) => expect(pdf.slice(offset).startsWith(`${i + 1} 0 obj`)).toBe(true));
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
  });
});
