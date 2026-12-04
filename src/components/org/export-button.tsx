"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { buildOrgCsv } from "@/lib/org/export";
import { buttonStyles } from "@/components/ui/button";

/** Builds the CSV in the browser and saves it as a file. */
export function ExportCsvButton({ orgId }: { orgId: string }) {
  const t = useTranslations("Org");
  const locale = useLocale() as Locale;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const csv = await buildOrgCsv(orgId, locale);
      if (csv === null) throw new Error("no organization");
      // The BOM lets Excel read Arabic text as UTF-8.
      const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `organization-report-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={download} disabled={busy} className={buttonStyles.primary}>
        {t("exportButton")}
      </button>
      {failed ? (
        <p role="alert" className="text-sm text-danger">
          {t("exportFailed")}
        </p>
      ) : null}
    </div>
  );
}
