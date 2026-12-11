"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/**
 * Print or save the receipt as PDF with the browser's own print dialog, which keeps Arabic
 * text shaping and the platform fonts exactly as shown. The page title becomes the receipt
 * number so the saved PDF is named after it.
 */
export function PrintButtons({ fileName }: { fileName: string }) {
  const t = useTranslations("Registrar.receipts");
  const print = () => {
    const before = document.title;
    document.title = fileName;
    window.print();
    document.title = before;
  };
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button onClick={print}>{t("print")}</Button>
      <Button variant="secondary" onClick={print}>
        {t("downloadPdf")}
      </Button>
      <span className="text-xs text-muted">{t("pdfHint")}</span>
    </div>
  );
}
