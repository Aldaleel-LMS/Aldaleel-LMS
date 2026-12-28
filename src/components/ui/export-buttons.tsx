"use client";

import { buttonStyles } from "@/components/ui/button";
import { downloadReport, EXPORT_FORMATS, type ExportFormat, type TableReport } from "@/lib/export/report";

/** PDF, Word and Excel buttons that save the same table. */
export function ExportButtons({
  report,
  name,
  disabled,
  label = (format) => format,
}: {
  report: () => TableReport;
  /** The file and sheet name. */
  name: string;
  disabled?: boolean;
  label?: (format: ExportFormat) => string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {EXPORT_FORMATS.map((format) => (
        <button
          key={format}
          type="button"
          disabled={disabled}
          onClick={() => void downloadReport(format, report(), name)}
          className={buttonStyles.secondary}
        >
          {label(format)}
        </button>
      ))}
    </div>
  );
}
