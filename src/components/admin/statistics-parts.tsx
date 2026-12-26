"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { writeXlsx } from "@/lib/exams/transfer/xlsx";
import { downloadXlsx } from "@/lib/download";
import { STATUSES, type Filters } from "@/lib/statistics/registrations";

export const field = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";

/** Trainer, programme, registration status and period. */
export function StatisticsFilters({
  value,
  onChange,
  trainers,
  programs,
}: {
  value: Filters;
  onChange: (next: Filters) => void;
  trainers: { id: string; name: string }[];
  programs: string[];
}) {
  const t = useTranslations("Statistics");
  const select = (key: "trainer" | "program" | "status", options: [string, string][]) => (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {t(key)}
      <select value={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.value })} className={field}>
        <option value="">{t("all")}</option>
        {options.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="flex flex-wrap items-end gap-3">
      {select("trainer", trainers.map((x) => [x.id, x.name]))}
      {select("program", programs.map((p) => [p, p]))}
      {select("status", STATUSES.map((s) => [s, t(`statuses.${s}`)]))}
      {(["from", "to"] as const).map((key) => (
        <label key={key} className="flex flex-col gap-1 text-sm font-medium">
          {t(key)}
          <input type="date" value={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.value })} className={field} />
        </label>
      ))}
    </div>
  );
}

/** A table with an Excel button that saves the same rows. */
export function ReportTable({
  title,
  heads,
  rows,
  onCell,
}: {
  title: string;
  heads: string[];
  rows: (string | number)[][];
  /** Returns a handler for the cells that open details. */
  onCell?: (row: number, column: number) => (() => void) | undefined;
}) {
  const t = useTranslations("Statistics");
  const locale = useLocale();
  async function exportExcel() {
    const data = await writeXlsx([
      {
        name: title.slice(0, 31),
        title,
        rows: [heads, ...rows.map((r) => r.map(String))],
        widths: heads.map(() => 18),
        rightToLeft: locale === "ar",
      },
    ]);
    downloadXlsx(data, title);
  }
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-brand">{title}</h2>
        <Button type="button" variant="secondary" onClick={exportExcel} disabled={rows.length === 0}>
          Excel
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t("none")}</p>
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
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-line">
                  {r.map((v, j) => {
                    const open = onCell?.(i, j);
                    return (
                      <td key={j} className="whitespace-nowrap p-3">
                        {open ? (
                          <button type="button" onClick={open} className="font-semibold text-brand underline">
                            {v}
                          </button>
                        ) : (
                          <bdi>{v}</bdi>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
