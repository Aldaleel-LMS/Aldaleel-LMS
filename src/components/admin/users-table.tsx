"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { ItemMenu, type MenuItem } from "@/components/admin/item-menu";
import { UserCard } from "@/components/admin/user-card";
import { SEARCH_BY, filterUsers, inGroup, NO_FILTER, type UserFilter } from "@/lib/admin/filter-users";
import { setUserActive } from "@/lib/admin/users";
import { ExportButtons } from "@/components/ui/export-buttons";
import { sortUsers, type UserColumn, type UserSort } from "@/lib/admin/sort-users";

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
  /** Every number and both names, to search one of them alone. */
  numbers?: string;
  /** The type as the list shows it, to search by it. */
  typeName?: string;
  names?: string;
  /** Signed up on their own, not added by staff. */
  self?: boolean;
  /** Course registrations, newest first. */
  courses: { courseId?: string; course: string; code?: string; status: string; date: string; until?: string }[];
};

const PAGE = 25;
// Three shades of the brand teal, darkest for the admins, on each list's heading and the head of its table.
const TINT = {
  staff: "bg-brand text-white",
  trainers: "bg-[#2b827d] text-white",
  users: "bg-[#cbe6e4] text-brand",
} as const;
const GROUPS = ["student", "registered", "alumni", "trainer", "registrar", "admin", "inactive"] as const;
const field = "min-h-11 rounded-lg border border-line bg-white px-3 font-normal";

/** The users, filtered as you type; the ticked ones (or all shown) can be exported to PDF, Word or Excel. */
export function UsersTable({
  rows,
  me,
  limited,
  startSelfOnly = false,
  base = "/admin",
}: {
  base?: string;
  rows: UserRow[];
  /** The signed-in account: it cannot switch itself off or delete itself. */
  me: string;
  /** The registration manager edits and registers only. */
  limited: boolean;
  startSelfOnly?: boolean;
}) {
  const t = useTranslations("Users");
  const tr = useTranslations("Registration");
  const ts = useTranslations("Subscribers");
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
  const shown = sortUsers(filterUsers(rows.map((u) => ({ ...u, typeName: typeName(u.type) })), filter), sort, locale, (column, value) =>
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

  // PDF, Word and Excel carry what the list shows.
  const sheetHead = () => [t("col.number"), t("col.name"), t("col.type"), t("col.registered")];
  const sheetRows = () => exported.map((u) => [u.code ?? "", u.name, typeName(u.type), u.registered]);
  const today = () => new Date().toISOString().slice(0, 10);
  // The mark keeps the date reading left to right after the Arabic title.
  const reportTitle = () => `${t("title")} \u200E${today()}`;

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
    items.push({ label: ts("add"), onSelect: () => router.push(`${base}/subscribers?user=${u.id}`) });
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
  const sortHead = (column: UserColumn, title: string = t(`col.${column}`)) => {
    const active = sort?.column === column;
    return (
      <th scope="col" className="p-3 text-start font-semibold" aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}>
        <button type="button" onClick={() => sortBy(column)} className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap font-semibold">
          {title}
          <span aria-hidden="true" className={active ? "" : "opacity-70"}>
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
    </>
  );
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
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("searchBy")}
          <select value={filter.by} onChange={(e) => narrow({ by: e.target.value as UserFilter["by"] })} className={field}>
            <option value="">{t("everyone")}</option>
            {SEARCH_BY.map((k) => (
              <option key={k} value={k}>
                {t(`by.${k}` as "by.name")}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("search")}
          <input type="search" value={filter.text} onChange={(e) => narrow({ text: e.target.value })} dir="auto" className={field} />
        </label>
        {base === "/registration" ? (
          <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4" checked={filter.selfOnly} onChange={(e) => narrow({ selfOnly: e.target.checked })} />
            {tr("selfRegistered")}
          </label>
        ) : null}
      </div>
      {failed ? <Alert tone="error">{te.has(failed) ? te(failed as "generic") : te("generic")}</Alert> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{t("count", { count: shown.length })}</p>
        <ExportButtons
          name={t("title")}
          disabled={shown.length === 0}
          report={() => ({
            title: reportTitle(),
            head: sheetHead(),
            rows: sheetRows(),
            widths: [14, 32, 18, 16],
            rightToLeft: locale === "ar",
          })}
          // Nothing ticked: "Export"; some: how many; every one: "Export all".
          label={(format) =>
            selected.length === 0
              ? t("export", { format })
              : selected.length === rows.length
                ? t("exportAll", { format })
                : t("exportSelected", { count: selected.length, format })
          }
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        groups.map((g) => (
        <section key={g.key} aria-labelledby={`users-${g.key}`} className="flex flex-col gap-2">
          <h2 id={`users-${g.key}`} className={`rounded-lg px-3 py-2 text-lg font-bold ${TINT[g.key]}`}>
            {t(`list.${g.key}`)} ({g.all.length})
          </h2>
          {/* Wide screens: a table that fits without sideways scrolling. */}
          <div className="hidden rounded-xl border border-line bg-white lg:block">
            <table className="w-full table-fixed [&_td]:break-words">
              {/* The same widths in all three lists, so their columns line up. */}
              <colgroup>
                <col className="w-12" />
                <col className="w-[20%]" />
                <col />
                <col className="w-[18%]" />
                <col className="w-[18%]" />
                <col className="w-16" />
              </colgroup>
              <thead className={`${TINT[g.key]} [&_th:first-child]:rounded-ss-xl [&_th:last-child]:rounded-se-xl [&_th]:bg-inherit`}>
                <tr>
                  <th className="p-3 text-start">{selectAll(g.all)}</th>
                  {sortHead("number", g.key === "trainers" ? t("trainerNo") : undefined)}
                  {sortHead("name")}
                  {sortHead("type")}
                  {sortHead("registered")}
                  <th className="p-2">
                    <span className="sr-only">{t("edit")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((u) => (
                  <tr key={u.id} className="border-t border-line align-top">
                    <td className="p-3">{tick(u)}</td>
                    <td className="whitespace-nowrap p-3 font-semibold">
                      <bdi dir="ltr">{u.code ?? ""}</bdi>
                    </td>
                    <td className="p-3">{who(u)}</td>
                    <td className="whitespace-nowrap p-3">{typeName(u.type)}</td>
                    <td className="whitespace-nowrap p-3">
                      <bdi dir="ltr">{u.registered}</bdi>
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
                  <div>{who(u)}</div>
                  <p className="text-muted">
                    {typeName(u.type)} · <bdi dir="ltr">{u.registered}</bdi>
                  </p>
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
