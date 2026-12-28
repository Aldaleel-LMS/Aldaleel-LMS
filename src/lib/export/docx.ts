import { zip } from "@/lib/exams/transfer/zip";
import type { Report } from "@/lib/admin/pdf-report";

// A table report as a Word document, written without a library.

const escapeXml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");

const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

export async function writeDocx({ title, head, rows, rightToLeft }: Report): Promise<Uint8Array> {
  const paragraph = (text: string, bold = false, size = 18) =>
    `<w:p><w:pPr>${rightToLeft ? "<w:bidi/>" : ""}<w:spacing w:after="0"/></w:pPr><w:r><w:rPr>` +
    `<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>${bold ? "<w:b/><w:bCs/>" : ""}` +
    `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>${isArabic(text) ? "<w:rtl/>" : ""}</w:rPr>` +
    `<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  const row = (cells: string[], header: boolean) =>
    `<w:tr>${header ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}` +
    head
      .map(
        (_, i) =>
          `<w:tc><w:tcPr>${header ? '<w:shd w:val="clear" w:fill="E4F1F0"/>' : ""}</w:tcPr>${paragraph(cells[i] ?? "", header)}</w:tc>`,
      )
      .join("") +
    `</w:tr>`;
  const border = ["top", "left", "bottom", "right", "insideH", "insideV"]
    .map((side) => `<w:${side} w:val="single" w:sz="4" w:color="D5DFE1"/>`)
    .join("");
  // A wide table turns the page.
  const landscape = head.length > 4;
  const document =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>` +
    paragraph(title, true, 28) +
    `<w:tbl><w:tblPr>${rightToLeft ? "<w:bidiVisual/>" : ""}<w:tblW w:w="5000" w:type="pct"/>` +
    `<w:tblBorders>${border}</w:tblBorders></w:tblPr>` +
    row(head, true) +
    rows.map((r) => row(r, false)).join("") +
    `</w:tbl><w:p/><w:sectPr>` +
    (landscape ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>' : '<w:pgSz w:w="11906" w:h="16838"/>') +
    `<w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="0" w:footer="0" w:gutter="0"/>` +
    `</w:sectPr></w:body></w:document>`;

  const ns = "http://schemas.openxmlformats.org";
  const enc = new TextEncoder();
  return zip(
    [
      {
        name: "[Content_Types].xml",
        data:
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${ns}/package/2006/content-types">` +
          `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
          `<Default Extension="xml" ContentType="application/xml"/>` +
          `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
      },
      {
        name: "_rels/.rels",
        data:
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships">` +
          `<Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
      },
      { name: "word/document.xml", data: document },
    ].map((f) => ({ name: f.name, data: enc.encode(f.data) })),
  );
}
