"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { field, ReportTable, StatisticsFilters } from "@/components/admin/statistics-parts";
import { matches, NO_FILTERS, programsIn, summarize, type Registration } from "@/lib/statistics/registrations";
import type { Trainer } from "@/lib/statistics/load";

export type IssuedCertificate = { trainerId: string; program: string; date: string; status: "issued" | "revoked" | "replaced" };

/** The company's totals, narrowed by trainer, programme, status and period. */
export function CompanyStatistics({
  rows,
  trainers,
  certificates,
  users,
}: {
  rows: Registration[];
  trainers: Trainer[];
  certificates: IssuedCertificate[];
  users: number;
}) {
  const t = useTranslations("Statistics");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [certStatus, setCertStatus] = useState("");
  const programs = programsIn(rows);
  const kept = rows.filter((r) => matches(r, filters));
  const certs = certificates.filter(
    (c) =>
      (!filters.trainer || c.trainerId === filters.trainer) &&
      (!filters.program || c.program === filters.program) &&
      (!filters.from || c.date >= filters.from) &&
      (!filters.to || c.date <= filters.to) &&
      (certStatus ? c.status === certStatus : c.status === "issued"),
  );
  const all = summarize(kept, programs);
  const cards: [string, number][] = [
    [t("users"), users],
    [t("trainees"), all.trainees],
    [t("trainers"), trainers.length],
    [t("registrations"), all.total],
    [t("certificates"), certs.length],
  ];
  const shown = filters.program ? [filters.program] : programs;

  return (
    <>
      <h1 className="text-xl font-bold text-brand">{t("companyTitle")}</h1>
      <StatisticsFilters value={filters} onChange={setFilters} trainers={trainers} programs={programs}>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("certificateStatus")}
          <select value={certStatus} onChange={(e) => setCertStatus(e.target.value)} className={field}>
            {(["", "revoked", "replaced"] as const).map((s) => (
              <option key={s} value={s}>
                {t(`certificateStatuses.${s || "issued"}`)}
              </option>
            ))}
          </select>
        </label>
      </StatisticsFilters>
      <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-white p-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-bold text-brand">{value}</dd>
          </div>
        ))}
      </dl>
      <ReportTable
        title={t("byProgram")}
        heads={[t("program"), t("registrations"), t("statuses.active"), t("statuses.completed"), t("statuses.cancelled"), t("certificates")]}
        rows={shown.map((p) => {
          const s = summarize(kept.filter((r) => r.program === p), [p]);
          return [p, s.total, s.active, s.completed, s.cancelled, certs.filter((c) => c.program === p).length];
        })}
      />
    </>
  );
}
