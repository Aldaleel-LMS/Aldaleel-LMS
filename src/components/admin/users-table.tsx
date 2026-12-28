"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { ItemMenu, type MenuItem } from "@/components/admin/item-menu";
import { UserCard } from "@/components/admin/user-card";
import { STATUS_STYLES } from "@/components/admin/status-styles";
import { filterUsers, inGroup, NO_FILTER, type UserFilter } from "@/lib/admin/filter-users";
import { setUserActive } from "@/lib/admin/users";
import { writeXlsx } from "@/lib/exams/transfer/xlsx";
import { AddToCourse, type Choice, type CoursePrice, type OpenGroup } from "@/components/admin/add-to-course";
import { writePdfReport } from "@/lib/admin/pdf-report";
import { sortUsers, USER_COLUMNS, type UserColumn, type UserSort } from "@/lib/admin/sort-users";

export type UserRow = {
  id: string;
  name: string;
  country?: string;
  city?: string;
  /** The hidden internal number; 1 is the owner account. */
  number?: number;
  /** What is shown: Super Admin, Admin, TR-001 or USR-0001. */
  code?: string;
  registered: string;
  email: string;
  phone: string;
  type: string;
  active: boolean;
  /** Everything the search box looks in: both names, email, phone. */
  search?: string;
  /** Signed up on their own, not added by staff. */
  self?: boolean;
  /** Course registrations, newest first. */
  courses: { courseId?: string; course: string; code?: string; status: string; date: string; until?: string }[];
};

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const PAGE = 25;
const GROUPS = ["student", "registered", "alumni", "trainer", "registrar", "admin", "inactive"] as const;
const STATUSES = ["confirmed", "pending", "completed", "expired", "cancelled"] as const;
const field = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";

/** The users, filtered as you type; the ticked ones (or all shown) can be exported to Excel or PDF. */
export function UsersTable({
  rows,
  courses,
  me,
  limited,
  startSelfOnly = false,
  base = "/admin",
  enrol,
}: {
  base?: string;
  rows: UserRow[];
  courses: Choice[];
  /** The signed-in account: it cannot switch itself off or delete itself. */
  me: string;
  /** The registration manager edits and registers only. */
  limited: boolean;
  startSelfOnly?: boolean;
  /** Given in Registration: what the ticked users can be added to. */
  enrol?: { courses: Choice[]; trainers: Choice[]; prices: Record<string, CoursePrice>; groups: OpenGroup[] };
}) {
  const t = useTranslations("Users");
  const tr = useTranslations("Registration");
  const te = useTranslations("Forms.errors");
  const locale = useLocale();
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [sort, setSort] = useState<UserSort | null>(null);
  const [filter, setFilter] = useState<UserFilter>({ ...NO_FILTER, selfOnly: startSelfOnly });
  const [page, setPage] = useState(0);
  const [failed, setFailed] = useState("");
  /** Whose card is open: it opens from the name, by pointer or keyboard. */
  const [card, setCard] = useState<string | null>(null);
  const narrow = (part: Partial<UserFilter>) => {
    setFilter((f) => ({ ...f, ...part }));
    setPage(0);
  };
  const statusName = (s: string) => t(`status.${s}` as "status.confirmed");
  const typeName = (s: string) => t(`type.${s}` as "type.student");
  const shown = sortUsers(filterUsers(rows, filter), sort, locale, (column, value) =>
    column === "type" ? typeName(value) : statusName(value),
  );
  // A new search can drop ticked users from the list: only those still shown count.
  const selected = shown.filter((r) => picked.includes(r.id));
  const exported = selected.length > 0 ? selected : shown;
  // Three lists: the admins, the trainers, and everyone else. Only the last one grows enough to need pages.
  const groupOf = (u: UserRow) => (u.type === "admin" || u.type === "registrar" ? "staff" : u.type === "trainer" ? "trainers" : "users");
  const members = (key: string) => shown.filter((u) => groupOf(u) === key);
  const pages = Math.max(1, Math.ceil(members("users").length / PAGE));
  const current = Math.min(page, pages - 1);
  const groups = (["staff", "trainers", "users"] as const)
    .map((key) => {
      const all = members(key);
      return { key, all, rows: key === "users" ? all.slice(current * PAGE, (current + 1) * PAGE) : all };
    })
    .filter((g) => g.all.length > 0);
  const sortBy = (column: UserColumn) =>
    setSort((old) => ({ column, descending: old?.column === column && !old.descending }));

  // Excel and PDF carry the same columns, one line per registration so it can be filtered by course.
  const sheetHead = () => [
    t("col.number"),
    t("regNo"),
    ...USER_COLUMNS.slice(1, 6).map((c) => t(`col.${c}`)),
    t("col.account"),
    ...USER_COLUMNS.slice(6).map((c) => t(`col.${c}`)),
  ];
  const sheetRows = () =>
    exported.flatMap((u) =>
      (u.courses.length > 0 ? u.courses : [null]).map((c) => [
        u.code ?? "",
        c?.code ?? "",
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
  const today = () => new Date().toISOString().slice(0, 10);
  // The mark keeps the date reading left to right after the Arabic title.
  const reportTitle = () => `${t("title")} \u200E${today()}`;

  function download(data: Uint8Array, mime: string, extension: string) {
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type: mime }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${t("title")} ${today()}.${extension}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function exportPdf() {
    const data = await writePdfReport({
      title: reportTitle(),
      head: sheetHead(),
      rows: sheetRows(),
      rightToLeft: locale === "ar",
    });
    download(data, "application/pdf", "pdf");
  }

  async function exportExcel() {
    const data = await writeXlsx([
      {
        name: t("title"),
        title: reportTitle(),
        rows: [sheetHead(), ...sheetRows()],
        widths: [12, 14, 30, 14, 16, 32, 18, 12, 16, 16, 40],
        rightToLeft: locale === "ar",
      },
    ]);
    download(data, XLSX_MIME, "xlsx");
  }

  const toggle = (id: string) =>
    setPicked((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));

  async function switchAccount(u: UserRow) {
    if (u.active && !window.confirm(t("confirmDeactivate", { name: u.name || u.email }))) return;
    const form = new FormData();
    form.set("id", u.id);
    form.set("active", u.active ? "0" : "1");
    const result = await setUserActive({}, form);
    setFailed(result.error ?? "");
  }

  function menu(u: UserRow): MenuItem[] {
    const open = (anchor = "") => router.push(`${base}/users/edit?id=${u.id}${anchor}`);
    const items: MenuItem[] = [{ label: t("edit"), onSelect: () => open() }];
    if (enrol) {
      items.push({
        label: tr("addToCourse"),
        onSelect: () => {
          setPicked([u.id]);
          requestAnimationFrame(() => document.getElementById("add-to-course")?.scrollIntoView({ behavior: "smooth" }));
        },
      });
    } else if (!limited) items.push({ label: tr("addToCourse"), onSelect: () => open("#courses") });
    if (limited || u.id === me) return items;
    items.push(
      { label: t("setPassword"), onSelect: () => open("#password") },
      { label: u.active ? t("deactivate") : t("activate"), onSelect: () => void switchAccount(u) },
      { label: t("delete"), onSelect: () => open("#delete"), danger: true },
    );
    return items;
  }

  const count = (group: string) => rows.filter((u) => inGroup(u, group)).length;
  const groupName = (g: string) => (g === "inactive" ? t("inactive") : typeName(g));
  const sortHead = (column: UserColumn) => {
    const active = sort?.column === column;
    return (
      <th scope="col" className="p-3 text-start font-semibold" aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}>
        <button type="button" onClick={() => sortBy(column)} className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap font-semibold">
          {t(`col.${column}`)}
          <span aria-hidden="true" className={active ? "" : "text-muted"}>
            {active ? (sort.descending ? "▼" : "▲") : "↕"}
          </span>
        </button>
      </th>
    );
  };
  const tick = (u: UserRow) => (
    <input
      type="checkbox"
      className="size-4"
      aria-label={t("selectUser", { name: u.name || u.email })}
      checked={picked.includes(u.id)}
      onChange={() => toggle(u.id)}
    />
  );
  const who = (u: UserRow) => (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="text-start font-semibold text-brand underline-offset-4 hover:underline"
        onClick={() => setCard(u.id)}
      >
        {u.name || "—"}
      </button>
      {u.active ? null : <span className="ms-2 font-medium text-danger">{t("inactive")}</span>}
      <span className="block text-muted">
        <bdi dir="ltr" className="[overflow-wrap:anywhere]">{u.email.replace("@", "\u200b@")}</bdi>
      </span>
      {u.phone ? (
        <span className="block text-muted">
          <bdi dir="ltr">{u.phone}</bdi>
        </span>
      ) : null}
    </>
  );
  // One trainee number per course registration, in the order of the courses column.
  const traineeCodes = (u: UserRow) =>
    u.courses.length === 0
      ? "—"
      : u.courses.map((c, i) => (
          <bdi key={i} dir="ltr" className="mb-1 block last:mb-0">
            {c.code || "—"}
          </bdi>
        ));
  const theirCourses = (u: UserRow) =>
    u.courses.length === 0
      ? "—"
      : u.courses.map((c, i) => (
          <span key={i} className="mb-1 flex flex-wrap items-center gap-2 last:mb-0">
            <span>{c.course}</span>
            <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_STYLES[c.status] ?? "bg-canvas"}`}>
              {statusName(c.status)}
            </span>
            {c.until && (c.status === "confirmed" || c.status === "expired") ? (
              <span className="text-muted">
                {t("until")} <bdi dir="ltr">{c.until}</bdi>
              </span>
            ) : null}
          </span>
        ));
  // The box at the head of a list ticks or unticks that list only.
  const selectAll = (list: UserRow[]) => (
    <input
      type="checkbox"
      className="size-4"
      aria-label={t("selectAll")}
      checked={list.every((u) => picked.includes(u.id))}
      onChange={(e) => {
        const ids = list.map((u) => u.id);
        setPicked((old) => (e.target.checked ? [...new Set([...old, ...ids])] : old.filter((id) => !ids.includes(id))));
      }}
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {["", ...GROUPS].map((g) => {
          const n = count(g);
          if (g && n === 0) return null;
          const active = filter.group === g;
          return (
            <button
              key={g || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => narrow({ group: active ? "" : g })}
              className={`min-w-24 rounded-xl border px-4 py-2 text-start ${active ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand"}`}
            >
              <span className="block text-xl font-bold">{n}</span>
              <span className="text-sm">{g ? groupName(g) : t("everyone")}</span>
            </button>
          );
        })}
      </div>
      <div role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("search")}
          <input type="search" value={filter.text} onChange={(e) => narrow({ text: e.target.value })} dir="auto" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("course")}
          <select value={filter.course} onChange={(e) => narrow({ course: e.target.value })} className={`${field} max-w-72`}>
            <option value="">{t("anyCourse")}</option>
            {courses.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("col.status")}
          <select value={filter.status} onChange={(e) => narrow({ status: e.target.value })} className={field}>
            <option value="">{t("anyStatus")}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusName(s)}
              </option>
            ))}
          </select>
        </label>
        {enrol ? (
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4" checked={filter.selfOnly} onChange={(e) => narrow({ selfOnly: e.target.checked })} />
            {tr("selfRegistered")}
          </label>
        ) : null}
      </div>
      {enrol ? (
        <div id="add-to-course" hidden={selected.length === 0}>
          <AddToCourse
            key={selected.length === 1 ? selected[0].id : "many"}
            users={selected.map((u) => u.id)}
            {...enrol}
          />
        </div>
      ) : null}
      {failed ? <Alert tone="error">{te.has(failed) ? te(failed as "generic") : te("generic")}</Alert> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{t("count", { count: shown.length })}</p>
        <div className="flex flex-wrap gap-2">
          {(["Excel", "PDF"] as const).map((format) => (
            <button
              key={format}
              type="button"
              disabled={shown.length === 0}
              onClick={format === "Excel" ? exportExcel : exportPdf}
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
      </div>
      {shown.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        groups.map((g) => (
        <section key={g.key} aria-labelledby={`users-${g.key}`} className="flex flex-col gap-2">
          <h2 id={`users-${g.key}`} className="text-lg font-bold text-brand">
            {t(`list.${g.key}`)} ({g.all.length})
          </h2>
          {/* Wide screens: a table that fits without sideways scrolling. */}
          <div className="hidden rounded-xl border border-line bg-white lg:block">
            <table className="w-full">
              <thead className="bg-brand-light text-brand">
                <tr>
                  <th className="p-2 text-start">{selectAll(g.all)}</th>
                  {sortHead("number")}
                  <th scope="col" className="whitespace-nowrap p-2 text-start font-semibold">{t("regNo")}</th>
                  {sortHead("name")}
                  {sortHead("type")}
                  {sortHead("course")}
                  {sortHead("registered")}
                  <th className="p-2">
                    <span className="sr-only">{t("edit")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((u) => (
                  <tr key={u.id} className="border-t border-line align-top">
                    <td className="p-2">{tick(u)}</td>
                    <td className="whitespace-nowrap p-2 font-semibold" dir="ltr">
                      {u.code ?? ""}
                    </td>
                    <td className="whitespace-nowrap p-2 font-semibold">{traineeCodes(u)}</td>
                    <td className="p-2 min-[1440px]:whitespace-nowrap">{who(u)}</td>
                    <td className="whitespace-nowrap p-3">{typeName(u.type)}</td>
                    <td className="p-2">{theirCourses(u)}</td>
                    <td className="whitespace-nowrap p-3" dir="ltr">
                      {u.registered}
                    </td>
                    <td className="p-2">
                      <ItemMenu items={menu(u)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Phones: one card per user. */}
          <div className="flex flex-col gap-2 lg:hidden">
            <label className="flex items-center gap-2 text-sm font-medium">
              {selectAll(g.all)}
              {t("selectAll")}
            </label>
            {g.rows.map((u) => (
              <div key={u.id} className="flex gap-3 rounded-xl border border-line bg-white p-3">
                {tick(u)}
                <div className="flex min-w-0 flex-1 flex-col gap-1 break-words">
                  <p className="font-semibold">
                    <bdi dir="ltr">{u.code ?? ""}</bdi>
                  </p>
                  <div className="font-semibold">{traineeCodes(u)}</div>
                  <div>{who(u)}</div>
                  <p className="text-muted">
                    {typeName(u.type)} · <bdi dir="ltr">{u.registered}</bdi>
                  </p>
                  <div>{theirCourses(u)}</div>
                </div>
                <ItemMenu items={menu(u)} />
              </div>
            ))}
          </div>
        </section>
        ))
      )}
      {pages > 1 ? (
        <div className="flex items-center justify-center gap-3">
          <button type="button" className={buttonStyles.secondary} disabled={current === 0} onClick={() => setPage(current - 1)}>
            {t("prevPage")}
          </button>
          <span className="text-sm">{t("pageOf", { page: current + 1, pages })}</span>
          <button type="button" className={buttonStyles.secondary} disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
            {t("nextPage")}
          </button>
        </div>
      ) : null}
      {rows
        .filter((u) => u.id === card)
        .map((u) => (
          <UserCard key={u.id} user={u} typeName={typeName} statusName={statusName} onClose={() => setCard(null)} />
        ))}
    </div>
  );
}
