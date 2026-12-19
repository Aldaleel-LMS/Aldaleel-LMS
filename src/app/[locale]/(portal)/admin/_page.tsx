import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { courseOptions } from "@/lib/admin/ops-queries";
import { dashboardRange, toMetrics, type Metric } from "@/lib/admin/dashboard";
import { requestTime, tripoliDay, TRIPOLI } from "@/lib/trainer/stats";
import { uuid } from "@/lib/validation/common";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonStyles } from "@/components/ui/button";

import { QuickActions } from "@/components/permissions/permission-views";
import { ADMIN_SECTIONS } from "@/lib/permissions/sections";
import { getCurrentUser } from "@/lib/auth/dal";
import TrainerOverview from "./_trainer-overview";
import { StaffAlerts } from "@/components/portal/staff-alerts";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Portal" });
  return { title: t("admin") };
}

type Tile = { metric: Metric; href: string; money?: boolean };

const SECTIONS: { key: string; tiles: Tile[] }[] = [
  {
    key: "registrations",
    tiles: [
      { metric: "enrollments", href: "/admin/groups" },
      { metric: "enrollments_pending", href: "/admin/groups" },
      { metric: "enrollments_confirmed", href: "/admin/groups" },
      { metric: "enrollments_completed", href: "/admin/groups" },
      { metric: "enrollments_cancelled", href: "/admin/groups" },
      { metric: "open_groups", href: "/admin/groups" },
    ],
  },
  {
    key: "money",
    tiles: [
      { metric: "revenue_lyd", href: "/admin/registration/payments", money: true },
      { metric: "payments_approved", href: "/admin/registration/payments" },
      { metric: "payments_pending", href: "/admin/registration/payments" },
    ],
  },
  {
    key: "learning",
    tiles: [
      { metric: "exam_attempts", href: "/admin/exams" },
      { metric: "exam_passed", href: "/admin/exams" },
      { metric: "certificates", href: "/admin/certificates" },
      { metric: "ratings", href: "/admin/ratings" },
      { metric: "rating_average", href: "/admin/ratings" },
    ],
  },
  {
    key: "people",
    tiles: [
      { metric: "new_users", href: "/admin/users" },
      { metric: "requests_new", href: "/admin/requests" },
      { metric: "ai_messages", href: "/admin/ai-tutor" },
    ],
  },
];
// Figures that have no meaning for a single course.
const ALL_COURSES_ONLY: Metric[] = ["new_users", "ai_messages"];

export default async function AdminPage({ params, searchParams }: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  // A trainer without the admin role gets the trainer overview: their groups and today's sessions.
  const user = await getCurrentUser();
  if (!user?.roles.includes("admin")) return <TrainerOverview params={params} searchParams={searchParams} />;
  const sp = await searchParams;
  if (sp.view === "permissions") {
    const t = await getTranslations("Permissions");
    return (
      <>
        <h1 className="text-2xl font-bold text-brand">{t("viewPermissions")}</h1>
        <QuickActions
          sections={ADMIN_SECTIONS}
          detailsHref="/admin/permissions"
          detailsLabel="seeAllAdmin"
          titledByPage
        />
      </>
    );
  }
  const range = dashboardRange(sp.from, sp.to, tripoliDay(requestTime()));
  const course = typeof sp.course === "string" && uuid.safeParse(sp.course).success ? sp.course : null;
  const supabase = await createClient();
  const [t, d, common, format, courses, figures, audit] = await Promise.all([
    getTranslations("Portal"),
    getTranslations("Dashboard"),
    getTranslations("Common"),
    getFormatter(),
    courseOptions(locale as Locale),
    supabase.rpc("admin_dashboard", { p_from: range.from, p_to: range.to, p_course: course }),
    supabase
      .from("audit_logs")
      .select("id, action, entity, entity_id, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);
  const m = toMetrics(figures.data ?? []);
  const show = (tile: Tile) => {
    const v = m[tile.metric];
    if (v === null || (course && ALL_COURSES_ONLY.includes(tile.metric))) return "—";
    return tile.money ? format.number(v, { style: "currency", currency: "LYD" }) : format.number(v);
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("overviewTitle")}</h1>
      <StaffAlerts locale={locale as Locale} />

      <form
        method="get"
        className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 sm:items-end lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)_auto]"
      >
        <label className="flex min-w-0 flex-col gap-1 text-sm">
          <span className="text-muted">{d("from")}</span>
          <input
            type="date"
            name="from"
            defaultValue={range.from}
            className="min-h-11 rounded-lg border border-line px-3"
            dir="ltr"
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-sm">
          <span className="text-muted">{d("to")}</span>
          <input
            type="date"
            name="to"
            defaultValue={range.to}
            className="min-h-11 rounded-lg border border-line px-3"
            dir="ltr"
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-sm">
          <span className="text-muted">{d("course")}</span>
          <select
            name="course"
            defaultValue={course ?? ""}
            className="min-h-11 rounded-lg border border-line bg-white px-3"
          >
            <option value="">{d("allCourses")}</option>
            {courses.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={buttonStyles.primary}>
          {d("apply")}
        </button>
      </form>
      <p className="text-sm text-muted">{d("note")}</p>
      {figures.error ? <EmptyState>{d("error")}</EmptyState> : null}

      {SECTIONS.map((s) => (
        <section key={s.key} aria-labelledby={`dash-${s.key}`} className="flex flex-col gap-2">
          <h2 id={`dash-${s.key}`} className="text-lg font-bold text-brand">
            {d(`sections.${s.key}` as "sections.money")}
          </h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {s.tiles.map((tile) => (
              <Link
                key={tile.metric}
                href={tile.href}
                className="rounded-xl border border-line bg-white p-4 no-underline hover:border-brand-2"
              >
                <span className="text-sm text-muted">{d(`metrics.${tile.metric}`)}</span>
                <div className="font-latin text-2xl font-semibold text-brand">{show(tile)}</div>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-brand">{t("adminAudit")}</h2>
          <Link href="/admin/audit" className="text-sm">
            {d("seeAudit")}
          </Link>
        </div>
        {audit.data && audit.data.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {audit.data.map((row) => (
              <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span dir="ltr" className="font-latin">
                  {row.entity} · {row.action}
                </span>
                <time dateTime={row.created_at} className="text-muted">
                  {format.dateTime(new Date(row.created_at), {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: TRIPOLI,
                  })}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState>{common("noContentYet")}</EmptyState>
        )}
      </Card>
    </>
  );
}
