import { writePdfReport, type Report } from "@/lib/admin/pdf-report";
import { writeXlsx } from "@/lib/exams/transfer/xlsx";
import { writeDocx } from "@/lib/export/docx";

// Every export in the system offers the same three kinds of file.

export const EXPORT_FORMATS = ["PDF", "Word", "Excel"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export type TableReport = Report & { /** Excel column widths. */ widths?: number[] };

const FILES: Record<ExportFormat, { extension: string; mime: string }> = {
  PDF: { extension: "pdf", mime: "application/pdf" },
  Word: { extension: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  Excel: { extension: "xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
};

export async function reportFile(format: ExportFormat, report: TableReport, sheet: string) {
  const { extension, mime } = FILES[format];
  const data =
    format === "PDF"
      ? await writePdfReport(report)
      : format === "Word"
        ? await writeDocx(report)
        : await writeXlsx([
            {
              name: sheet.slice(0, 31),
              title: report.title,
              rows: [report.head, ...report.rows],
              widths: report.widths ?? report.head.map(() => 18),
              rightToLeft: report.rightToLeft,
            },
          ]);
  return { data, mime, extension };
}

/** Saves the report, named with today's date. */
export async function downloadReport(format: ExportFormat, report: TableReport, name: string) {
  const { data, mime, extension } = await reportFile(format, report, name);
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name} ${new Date().toISOString().slice(0, 10)}.${extension}`;
  a.click();
  URL.revokeObjectURL(url);
}
