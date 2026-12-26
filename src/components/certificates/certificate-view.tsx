"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { CertificateSheet, type SheetData } from "@/components/certificates/certificate-sheet";
import { assetPaths, type Design } from "@/lib/certificates/design";
import { useAssetUrls } from "@/lib/certificates/asset-urls";

const PRINT_CSS = `@media print {
  @page { size: A4 landscape; margin: 0; }
  body * { visibility: hidden !important; }
  #certificate, #certificate * { visibility: visible !important; }
  #certificate { position: fixed !important; top: 0; left: 0; width: 297mm !important; max-width: none !important; }
}`;

/** One issued certificate, with its print button (the print window also saves a PDF). */
export function CertificateView({ design, data }: { design: Design; data: SheetData }) {
  const t = useTranslations("Certificates");
  const images = useAssetUrls(assetPaths(design));
  return (
    <div className="flex flex-col gap-3">
      <style>{PRINT_CSS}</style>
      <div>
        <Button type="button" onClick={() => window.print()}>{t("print")}</Button>
      </div>
      <div id="certificate" className="max-w-5xl">
        <CertificateSheet design={design} data={data} images={images} />
      </div>
    </div>
  );
}
