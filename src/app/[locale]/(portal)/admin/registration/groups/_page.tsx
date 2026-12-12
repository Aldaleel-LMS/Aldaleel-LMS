import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { CourseName } from "@/components/content/course-logo";
import { GroupState } from "@/components/registrar/pay-status";

/**
 * Courses and their groups, read-only for the officer: dates, seats, state (open / full /
 * closed), the published fee and how many enrolled trainees paid in full or in part.
 * Groups, prices and states are set by the administration.
 */
export default async function Page({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/registration/groups">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const supabase = await createClient();
  const [t, format, res] = await Promise.all([
    getTranslations("Registrar"),
    getFormatter(),
    supabase.rpc("registrar_groups", { p_search: q || undefined }),
  ]);
  const rows = res.data ?? [];
  const byCourse = new Map<string, typeof rows>();
  for (const g of rows) byCourse.set(g.course_id, [...(byCourse.get(g.course_id) ?? []), g]);
  const money = (n: number | null) =>
    n == null
      ? t("payments.feeNotSet")
      : format.number(Number(n), {
          style: "currency",
          currency: "LYD",
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
  const day = (d: string | null) => (d ? format.dateTime(new Date(d), { dateStyle: "medium" }) : "—");

  return (
    <>
      <AdminHeader title={t("groups.title")} />
      <p className="max-w-3xl text-sm text-muted">{t("groups.intro")}</p>
      <form role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium">
          {t("groups.search")}
          <input
            name="q"
            defaultValue={q}
            className="min-h-11 rounded-lg border border-line bg-white px-3 font-normal"
            dir="auto"
          />
        </label>
        <button type="submit" className={buttonStyles.secondary}>
          {t("trainees.searchButton")}
        </button>
      </form>
      {byCourse.size === 0 ? <EmptyState>{t("groups.none")}</EmptyState> : null}
      {[...byCourse.values()].map((list) => (
        <section key={list[0].course_id} className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-brand">
            <CourseName title={pick(list[0], "course_title", l)} />
          </h2>
          <Table
            head={[
              t("fields.groupCode"),
              t("groups.dates"),
              t("groups.seats"),
              t("groups.state"),
              t("fields.fee"),
              t("groups.payments"),
              "",
            ]}
          >
            {list.map((g) => (
              <tr key={g.id}>
                <td className="px-4 py-3 font-semibold whitespace-nowrap">
                  <bdi dir="ltr">{g.code}</bdi>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {day(g.starts_on)} – {day(g.ends_on)}
                </td>
                <td className="px-4 py-3 font-latin">
                  {Number(g.taken)} / {g.capacity}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <GroupState state={g.state} seats={Math.max(g.capacity - Number(g.taken), 0)} />
                </td>
                <td className="px-4 py-3">
                  <bdi dir="ltr">{money(g.fee_lyd)}</bdi>
                </td>
                <td className="px-4 py-3 text-xs">
                  {t("groups.payCounts", {
                    full: Number(g.paid_full),
                    partial: Number(g.paid_partial),
                    unpaid: Number(g.unpaid),
                  })}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/admin/registration/enrollments?course=${g.course_id}&group=${g.id}`}
                    className="text-sm whitespace-nowrap"
                  >
                    {t("groups.viewEnrollments")}
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        </section>
      ))}
      <p className="text-sm text-muted">{t("groups.adminNote")}</p>
    </>
  );
}
