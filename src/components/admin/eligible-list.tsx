"use client";

import { useTranslations } from "next-intl";
import { IssueForm } from "@/components/admin/certificate-forms";
import { EmptyState } from "@/components/ui/empty-state";

/** Trainees who met the course's requirements and wait for their certificate. */
export function EligibleList({ rows }: { rows: { id: string; name: string; course: string; reg: string }[] }) {
  const t = useTranslations("Certificates");
  if (rows.length === 0) return <EmptyState>{t("noneEligible")}</EmptyState>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((e) => (
        <li key={e.id} className="rounded-xl border border-line bg-white p-4">
          <p className="text-sm text-muted">
            {t("regNo")}: <bdi dir="ltr">{e.reg || "—"}</bdi>
          </p>
          <p className="font-bold text-brand">{e.name || "—"}</p>
          <p className="text-sm text-muted">{e.course}</p>
          <IssueForm enrollmentId={e.id} holder={e.name} />
        </li>
      ))}
    </ul>
  );
}
