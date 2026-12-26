"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** The browser's print dialog, which also saves as PDF; the file takes the receipt number. */
export function PrintReceipt({ fileName }: { fileName: string }) {
  const t = useTranslations("Registration");
  return (
    <Button
      onClick={() => {
        const before = document.title;
        document.title = fileName;
        window.print();
        document.title = before;
      }}
    >
      {t("print")}
    </Button>
  );
}
