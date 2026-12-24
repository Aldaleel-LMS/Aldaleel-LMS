"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { writeXlsx } from "@/lib/exams/transfer/xlsx";
import { printOrientation } from "@/lib/admin/print-orientation";
import { sortUsers, UNSORTED_COLUMNS, USER_COLUMNS, type UserColumn, type UserSort } from "@/lib/admin/sort-users";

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

/** The users as a table; the ticked ones (or all listed) can be exported to Excel or PDF. */
export function UsersTable({ rows }: { rows: UserRow[] }) {
  const t = useTranslations("Users");
  const locale = useLocale();
  const [picked, setPicked] = useState<string[]>([]);
  const [sort, setSort] = useState<UserSort | null>(null);
  const [printing, setPrinting] = useState<{ orientation: "portrait" | "landscape"; name: string } | null>(null);
  const statusName = (s: string) => t(`status.${s}` as "status.confirmed");
  const typeName = (s: string) => t(`type.${s}` as "type.student");
  const shown = sortUsers(rows, sort, locale, (column, value) =>
    column === "type" ? typeName(value) : statusName(value),
  );
  // A new search can drop ticked users from the list: only those still shown count.
  const selected = shown.filter((r) => picked.includes(r.id));
  const exported = selected.length > 0 ? selected : shown;
  const sortBy = (column: UserColumn) =>
    setSort((old) => ({ column, descending: old?.column === column && !old.descending }));

  // Excel and PDF carry the same columns, one line per registration so it can be filtered by course.
  const sheetHead = () => [
    ...USER_COLUMNS.slice(0, 5).map((c) => t(`col.${c}`)),
    t("col.account"),
    ...USER_COLUMNS.slice(5).map((c) => t(`col.${c}`)),
  ];
  const sheetRows = () =>
    exported.flatMap((u) =>
      (u.courses.length > 0 ? u.courses : [null]).map((c) => [
        u.name,
        typeName(u.type),
        u.registered,
        u.email,
        u.phone,
        u.active ? t("activeState") : t("inactive"),
        c ? statusName(c.status) : "",
        c?.date ?? "",
        c?.course ?? "",
      ]),
    );
  // Also the title the browser prints in the page header, so it follows the language.
  const fileName = () => `${t("reportTitle")} ${new Date().toISOString().slice(0, 10)}`;

  // The PDF is the browser's own "Save as PDF", which shapes Arabic correctly.
  useEffect(() => {
    if (!printing) return;
    const title = document.title;
    const done = () => setPrinting(null);
    document.title = printing.name; // the suggested file name
    // The unnamed @page is the one every print window obeys; it is added only while printing.
    const page = new CSSStyleSheet();
    page.replaceSync(`@page { size: A4 ${printing.orientation}; margin: 10mm; }`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, page];
    window.addEventListener("afterprint", done, { once: true });
    window.print();
    return () => {
      document.title = title;
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== page);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  async function exportExcel() {
    const data = await writeXlsx([
      {
        name: t("reportTitle"),
        title: t("reportTitle"),
        rows: [sheetHead(), ...sheetRows()],
        widths: [30, 14, 16, 32, 18, 12, 16, 16, 40],
        rightToLeft: locale === "ar",
      },
    ]);
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type: XLSX_MIME }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName()}.xlsx`;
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
      <div className="flex flex-wrap gap-2">
        {(["Excel", "PDF"] as const).map((format) => (
          <button
            key={format}
            type="button"
            onClick={
              format === "Excel"
                ? exportExcel
                : () => setPrinting({ orientation: printOrientation([sheetHead(), ...sheetRows()]), name: fileName() })
            }
            className={buttonStyles.secondary}
          >
            {/* Nothing ticked: "Export"; some: how many; every one: "Export all". */}
            {selected.length === 0
              ? t("export", { format })
              : selected.length === rows.length
                ? t("exportAll", { format })
                : t("exportSelected", { count: selected.length, format })}
          </button>
        ))}
      </div>
      {printing
        ? createPortal(
            <div className="print-sheet">
              <h1>{t("reportTitle")}</h1>
              <table>
                <thead>
                  <tr>
                    {sheetHead().map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sheetRows().map((row, i) => (
                    <tr key={i}>
                      {row.map((cell, j) => (
                        <td key={j} dir="auto">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>,
            document.body,
          )
        : null}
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
              {USER_COLUMNS.map((column) => {
                const active = sort?.column === column;
                if (UNSORTED_COLUMNS.includes(column))
                  return (
                    <th key={column} scope="col" className="whitespace-nowrap p-3 text-start font-semibold">
                      {t(`col.${column}`)}
                    </th>
                  );
                return (
                  <th
                    key={column}
                    scope="col"
                    className="p-3 text-start font-semibold"
                    aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}
                  >
                    <button
                      type="button"
                      onClick={() => sortBy(column)}
                      className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap font-semibold"
                    >
                      {t(`col.${column}`)}
                      <span aria-hidden="true" className={active ? "" : "text-muted"}>
                        {active ? (sort.descending ? "▼" : "▲") : "↕"}
                      </span>
                    </button>
                  </th>
                );
              })}
              <th className="p-3">
                <span className="sr-only">{t("edit")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((u) => (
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
                  {u.active ? null : (
                    <span className="ms-2 text-xs font-medium text-danger">{t("inactive")}</span>
                  )}
                </td>
                <td className="whitespace-nowrap p-3">{typeName(u.type)}</td>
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
