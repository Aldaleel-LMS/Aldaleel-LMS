"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ReportTable, StatisticsFilters } from "@/components/admin/statistics-parts";
import { matches, NO_FILTERS, NO_TRAINER, programsIn, summarize, type Registration } from "@/lib/statistics/registrations";
import type { Trainer } from "@/lib/statistics/load";

/** Each trainer's registrations by programme; a number opens the people behind it. */
export function InstructorStatistics({ rows, trainers }: { rows: Registration[]; trainers: Trainer[] }) {
  const t = useTranslations("Statistics");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [open, setOpen] = useState<{ trainer: string; program: string } | null>(null);
  const programs = programsIn(rows);
  const shownPrograms = filters.program ? [filters.program] : programs;
  const kept = rows.filter((r) => matches(r, filters));
  const everyone = [
    ...trainers,
    ...(kept.some((r) => r.trainerId === NO_TRAINER) ? [{ id: NO_TRAINER, name: t("noTrainer"), code: "" }] : []),
  ].filter((x) => !filters.trainer || x.id === filters.trainer);
  const details = open
    ? kept.filter((r) => r.trainerId === open.trainer && (!open.program || r.program === open.program))
    : [];
  const opened = open ? everyone.find((x) => x.id === open.trainer) : undefined;

  return (
    <>
      <h1 className="text-xl font-bold text-brand">{t("instructorsTitle")}</h1>
      <StatisticsFilters value={filters} onChange={setFilters} trainers={trainers} programs={programs} />
      <ReportTable
        title={t("instructorsTitle")}
        heads={[t("trainer"), t("code"), t("total"), ...shownPrograms, t("statuses.active"), t("statuses.completed"), t("statuses.cancelled")]}
        rows={everyone.map((x) => {
          const s = summarize(kept.filter((r) => r.trainerId === x.id), shownPrograms);
          return [x.name, x.code || "—", s.total, ...s.perProgram, s.active, s.completed, s.cancelled];
        })}
        onCell={(row, column) => {
          const trainer = everyone[row].id;
          if (column === 2) return () => setOpen({ trainer, program: "" });
          const program = shownPrograms[column - 3];
          return program ? () => setOpen({ trainer, program }) : undefined;
        }}
      />
      {open && opened ? (
        <ReportTable
          title={`${opened.name} ${open.program}`.trim()}
          heads={[t("name"), t("userNo"), t("reg"), t("date"), t("status")]}
          rows={details.map((r) => [r.name, r.userNo, r.reg || "—", r.date, t(`statuses.${r.status}`)])}
        />
      ) : null}
    </>
  );
}
