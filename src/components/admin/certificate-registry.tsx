"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ExportButtons } from "@/components/ui/export-buttons";
import { SendCertificate } from "@/components/admin/send-certificate";

export type CertificateRecord = {
  id: string;
  number: string;
  name: string;
  user: string;
  course: string;
  trainer: string;
  trainerId: string;
  reg: string;
  issued: string;
  status: "issued" | "revoked" | "replaced";
  code: string;
  sent: string;
};

const COLUMNS = ["number", "name", "user", "course", "trainer", "reg", "issued", "status"] as const;
const field = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";

export type RegistryTrainer = { id: string; name: string; code: string };
/** The trainer whose own platform receives certificates. */
const LINKED_TRAINER = "A";

/** Every certificate the company has issued, under its trainer, searchable by any column. */
export function CertificateRegistry({ records, trainers }: { records: CertificateRecord[]; trainers: RegistryTrainer[] }) {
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

  const known = new Set(trainers.map((x) => x.id));
  const groups = [
    ...trainers.map((x) => ({ ...x, has: (r: CertificateRecord) => r.trainerId === x.id })),
    { id: "", name: t("noTrainer"), code: "", has: (r: CertificateRecord) => !known.has(r.trainerId) },
  ];

  const table = (rows: CertificateRecord[], canSend: boolean, external: boolean) => (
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
            {canSend ? <th className="p-3 text-start">{t("send.column")}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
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
              {canSend ? (
                <td className="p-3">
                  {r.status === "issued" ? <SendCertificate id={r.id} name={r.name} number={r.number} external={external} /> : "—"}
                  {r.sent ? <span className="mt-1 block text-xs text-muted">{t("send.sentOn", { date: r.sent })}</span> : null}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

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
        <ExportButtons
          name={t("registry")}
          disabled={shown.length === 0}
          report={() => ({
            title: t("registry"),
            head: heads,
            rows: shown.map((r) => COLUMNS.map((c) => cell(r, c))),
            widths: [18, 30, 14, 34, 24, 20, 14, 12],
            rightToLeft: locale === "ar",
          })}
        />
      </div>
      {groups.map((g) => {
        // Each trainee's certificates stay together.
        const rows = shown.filter(g.has).sort((a, b) => a.name.localeCompare(b.name) || a.issued.localeCompare(b.issued));
        if (!rows.length && (needle || status || !g.id)) return null;
        return (
          <div key={g.id || "none"} className="flex flex-col gap-2">
            <h3 className="font-semibold text-brand">
              {g.id ? t("columns.trainer") + ": " : ""}
              <bdi>{g.name}</bdi> ({rows.length})
            </h3>
            {rows.length === 0 ? (
              <p className="text-sm text-muted">{t("noRecords")}</p>
            ) : (
              table(rows, !!g.id, g.code === LINKED_TRAINER)
            )}
          </div>
        );
      })}
      {shown.length === 0 && (needle || status || !trainers.length) ? <p className="text-sm text-muted">{t("noRecords")}</p> : null}
    </section>
  );
}
