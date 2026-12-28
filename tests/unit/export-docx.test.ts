import { describe, expect, it } from "vitest";
import { writeDocx } from "@/lib/export/docx";
import { unzip } from "@/lib/exams/transfer/zip";

describe("Word report", () => {
  it("writes the title, every row and right-to-left layout", async () => {
    const bytes = await writeDocx({ title: "المستخدمون", head: ["الاسم", "Email"], rows: [["A & B <x>", "a@b.ly"]], rightToLeft: true });
    const files = await unzip(bytes);
    const xml = new TextDecoder().decode(files.get("word/document.xml")!);
    expect(files.has("[Content_Types].xml")).toBe(true);
    expect(xml).toContain("المستخدمون");
    expect(xml).toContain("A &amp; B &lt;x&gt;");
    expect(xml).toContain("<w:bidiVisual/>");
    expect(xml.match(/<w:tr>/g)).toHaveLength(2);
  });
});
