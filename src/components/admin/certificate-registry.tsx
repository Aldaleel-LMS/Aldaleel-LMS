"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { writeXlsx } from "@/lib/exams/transfer/xlsx";
import { downloadXlsx } from "@/lib/download";

export type CertificateRecord = {
  id: string;
  number: string;
  name: string;
  user: string;
  course: string;
  trainer: string;
  reg: string;
  issued: string;
  status: "issued" | "revoked" | "replaced";
  code: string;
};

const COLUMNS = ["number", "name", "user", "course", "trainer", "reg", "issued", "status"] as const;
const field = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";

/** Every certificate the company has issued, searchable by any column. */
export function CertificateRegistry({ records }: { records: CertificateRecord[] }) {
  const t = useTranslations("Certificates");
  const locale = useLocale();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = records.filter(
    (r) =>
      (!status || r.status === status) &&
      COLUMNS.some((c) => r[c].toLowerCase().includes(needle)),
  );
  const heads = COLUMNS.map((c) => t(`columns.${c}`));
  const cell = (r: CertificateRecord, c: (typeof COLUMNS)[number]) => (c === "status" ? t(`statuses.${r.status}`) : r[c]);

  async function exportExcel() {
    const data = await writeXlsx([
      {
        name: t("registry"),
        title: t("registry"),
        rows: [heads, ...shown.map((r) => COLUMNS.map((c) => cell(r, c)))],
        widths: [18, 30, 14, 34, 24, 20, 14, 12],
        rightToLeft: locale === "ar",
      },
    ]);
    downloadXlsx(data, t("registry"));
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-brand">{t("registry")}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("registrySearch")}
          <input value={q} onChange={(e) => setQ(e.target.value)} dir="auto" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("columns.status")}
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={field}>
            <option value="">{t("statuses.all")}</option>
            {(["issued", "revoked", "replaced"] as const).map((s) => (
              <option key={s} value={s}>
                {t(`statuses.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <Button type="button" variant="secondary" onClick={exportExcel} disabled={shown.length === 0}>
          Excel
        </Button>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">{t("noRecords")}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-surface text-brand">
              <tr>
                {heads.map((h) => (
                  <th key={h} className="whitespace-nowrap p-3 text-start">
                    {h}
                  </th>
                ))}
                <th className="p-3 text-start">{t("view")}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  {COLUMNS.map((c) => (
                    <td key={c} className="whitespace-nowrap p-3">
                      {c === "number" ? (
                        <Link href={`/verify/result?code=${r.code}`}>
                          <bdi dir="ltr">{r.number}</bdi>
                        </Link>
                      ) : (
                        <bdi>{cell(r, c)}</bdi>
                      )}
                    </td>
                  ))}
                  <td className="whitespace-nowrap p-3">
                    {r.status === "issued" ? <Link href={`/learn/certificate?id=${r.id}`}>{t("view")}</Link> : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
