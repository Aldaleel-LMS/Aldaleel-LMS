"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { writeXlsx } from "@/lib/exams/transfer/xlsx";

export type UserRow = {
  id: string;
  name: string;
  registered: string;
  email: string;
  phone: string;
  type: string;
  active: boolean;
  /** Course registrations, newest first. */
  courses: { course: string; status: string; date: string }[];
};

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** The users as a table; the ticked ones (or all listed) can be exported to Excel. */
export function UsersTable({ rows }: { rows: UserRow[] }) {
  const t = useTranslations("Users");
  const locale = useLocale();
  const [picked, setPicked] = useState<string[]>([]);
  // A new search can drop ticked users from the list: only those still shown count.
  const selected = rows.filter((r) => picked.includes(r.id));
  const exported = selected.length > 0 ? selected : rows;
  const head = [t("col.name"), t("col.registered"), t("col.email"), t("col.phone")];
  const courseHead = [t("col.status"), t("col.enrolled"), t("col.course")];
  const statusName = (s: string) => t(`status.${s}` as "status.confirmed");

  async function exportRows() {
    const data = await writeXlsx([
      {
        name: t("title"),
        rows: [
          [...head, t("col.type"), t("col.account"), ...courseHead],
          // One line per registration, so the sheet can be filtered by course.
          ...exported.flatMap((u) =>
            (u.courses.length > 0 ? u.courses : [null]).map((c) => [
              u.name,
              u.registered,
              u.email,
              u.phone,
              t(`type.${u.type}` as "type.student"),
              u.active ? t("activeState") : t("inactive"),
              c ? statusName(c.status) : "",
              c?.date ?? "",
              c?.course ?? "",
            ]),
          ),
        ],
        widths: [30, 16, 32, 18, 12, 12, 16, 16, 40],
        rightToLeft: locale === "ar",
      },
    ]);
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type: XLSX_MIME }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `users-${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // One line per registration, lined up across the three course columns.
  const lines = (u: UserRow, text: (c: UserRow["courses"][number]) => string) =>
    u.courses.length === 0
      ? "—"
      : u.courses.map((c, i) => (
          <span key={i} className="block whitespace-nowrap">
            {text(c)}
          </span>
        ));

  const toggle = (id: string) =>
    setPicked((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={exportRows} className={`${buttonStyles.secondary} self-start`}>
        {selected.length > 0 ? t("exportSelected", { count: selected.length }) : t("exportAll")}
      </button>
      <div className="relative overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-brand-light text-brand">
            <tr>
              <th className="p-3 text-start">
                <input
                  type="checkbox"
                  className="size-4"
                  aria-label={t("selectAll")}
                  checked={rows.length > 0 && selected.length === rows.length}
                  onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.id) : [])}
                />
              </th>
              {[...head, ...courseHead].map((h) => (
                <th key={h} scope="col" className="p-3 text-start font-semibold">
                  {h}
                </th>
              ))}
              <th className="p-3">
                <span className="sr-only">{t("edit")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-t border-line">
                <td className="p-3">
                  <input
                    type="checkbox"
                    className="size-4"
                    aria-label={t("selectUser", { name: u.name || u.email })}
                    checked={picked.includes(u.id)}
                    onChange={() => toggle(u.id)}
                  />
                </td>
                <td className="p-3">
                  <span className="font-semibold text-brand">{u.name || "—"}</span>
                  <span className="block text-xs text-muted">
                    {t(`type.${u.type}` as "type.student")}
                    {u.active ? null : <span className="ms-2 font-medium text-danger">{t("inactive")}</span>}
                  </span>
                </td>
                <td className="whitespace-nowrap p-3" dir="ltr">
                  {u.registered}
                </td>
                <td className="p-3" dir="ltr">
                  {u.email}
                </td>
                <td className="whitespace-nowrap p-3" dir="ltr">
                  {u.phone || "—"}
                </td>
                <td className="p-3">{lines(u, (c) => statusName(c.status))}</td>
                <td className="p-3">{lines(u, (c) => c.date)}</td>
                <td className="p-3">{lines(u, (c) => c.course)}</td>
                <td className="p-3">
                  <Link href={`/admin/users/edit?id=${u.id}`} className={buttonStyles.secondary}>
                    {t("edit")}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
