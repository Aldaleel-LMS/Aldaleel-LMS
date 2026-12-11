import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { INTEREST_PREFIX } from "@/lib/site/content";
import { COURSE_DEFINITIONS } from "@/lib/admin/course-definitions";
import { REQUEST_STATUSES } from "@/lib/validation/requests";
import { AdminHeader } from "@/components/admin/ui";
import { RequestForm } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PlainText } from "@/components/content/plain-text";
import { CourseName } from "@/components/content/course-logo";

type Kind = keyof typeof REQUEST_STATUSES;
const KINDS = Object.keys(REQUEST_STATUSES) as Kind[];

export default async function AdminRequestsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/requests">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const sp = await searchParams;
  const kind: Kind = KINDS.find((k) => k === sp.kind) ?? "contact";
  const course = COURSE_DEFINITIONS.find((d) => d.slug === sp.course);
  const [t, m, format, supabase] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Catalog.modes"),
    getFormatter(),
    createClient(),
  ]);
  const when = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium", timeStyle: "short" });

  type Item = {
    id: string;
    created_at: string;
    status: string;
    staff_note: string | null;
    quoted?: number | null;
    from: string;
    email: string;
    phone: string | null;
    lines: string[];
    message: string | null;
  };
  let items: Item[] = [];
  if (kind === "contact" || kind === "interest") {
    const { data } = await supabase
      .from("contact_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    const rows = (data ?? []).filter(
      (r) =>
        (r.subject?.startsWith(INTEREST_PREFIX) ?? false) === (kind === "interest") &&
        (kind !== "interest" || !course || r.subject === `${INTEREST_PREFIX} ${course.slug}`),
    );
    items = rows.map((r) => ({
      ...r,
      from: r.name,
      lines: r.subject ? [r.subject] : [],
      message: r.message,
    }));
  } else if (kind === "registration") {
    const { data } = await supabase
      .from("registration_requests")
      .select("*, courses(title_ar, title_en)")
      .order("created_at", { ascending: false })
      .limit(100);
    items = (data ?? []).map((r) => ({
      ...r,
      from: r.name,
      message: r.message,
      lines: [
        `${t("requestFields.course")}: ${r.courses ? pick(r.courses, "title", l) : "—"}`,
        ...(r.preferred_mode ? [m(r.preferred_mode as "in_person")] : []),
      ],
    }));
  } else {
    const { data } = await supabase
      .from("quotation_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    const ids = [...new Set((data ?? []).flatMap((r) => r.course_ids))];
    const { data: courses } = ids.length
      ? await supabase.from("courses").select("id, title_ar, title_en").in("id", ids)
      : { data: [] as { id: string; title_ar: string; title_en: string }[] };
    const title = (id: string) => {
      const c = courses?.find((x) => x.id === id);
      return c ? pick(c, "title", l) : id;
    };
    items = (data ?? []).map((r) => ({
      ...r,
      from: `${r.organization_name} · ${r.contact_name}`,
      message: r.message,
      quoted: r.quoted_amount_lyd,
      lines: [
        ...(r.course_ids.length
          ? [`${t("requestFields.course")}: ${r.course_ids.map(title).join("، ")}`]
          : []),
        ...(r.participants_count ? [`${t("requestFields.participants")}: ${r.participants_count}`] : []),
      ],
    }));
  }

  return (
    <>
      <AdminHeader title={t("requests")} />
      <nav aria-label={t("requests")} className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <Link
            key={k}
            href={`/admin/requests?kind=${k}`}
            aria-current={k === kind ? "page" : undefined}
            className={`rounded-full border px-4 py-1.5 text-sm no-underline ${k === kind ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}
          >
            {t(`requestKinds.${k}`)}
          </Link>
        ))}
      </nav>
      {kind === "interest" ? (
        <nav aria-label={t("courses")} className="flex flex-wrap items-center gap-2">
          {[undefined, ...COURSE_DEFINITIONS].map((d) => (
            <Link
              key={d?.slug ?? "all"}
              href={d ? `/admin/requests?kind=interest&course=${d.slug}` : "/admin/requests?kind=interest"}
              aria-current={d?.slug === course?.slug ? "page" : undefined}
              className={`rounded-full border px-3 py-1 text-sm no-underline ${d?.slug === course?.slug ? "border-brand bg-brand-light font-semibold text-brand" : "border-line bg-white text-ink"}`}
            >
              {d ? <CourseName slug={d.slug} title={pick(d, "title", l)} /> : t("allCourses")}
            </Link>
          ))}
          <span className="text-sm text-muted">{t("resultCount", { count: items.length })}</span>
        </nav>
      ) : null}
      {items.length === 0 ? (
        <EmptyState>{t("noRequests")}</EmptyState>
      ) : (
        items.map((r) => (
          <Card key={r.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold text-brand">{r.from}</h2>
              <time dateTime={r.created_at} className="text-sm text-muted">
                {when(r.created_at)}
              </time>
            </div>
            <p className="flex flex-wrap gap-x-4 text-sm" dir="ltr">
              <a href={`mailto:${r.email}`}>{r.email}</a>
              {r.phone ? <a href={`tel:${r.phone}`}>{r.phone}</a> : null}
            </p>
            {r.lines.map((line) => (
              <p key={line} className="text-sm text-muted">
                {line}
              </p>
            ))}
            {r.message ? <PlainText text={r.message} className="text-sm" /> : null}
            <RequestForm
              kind={kind}
              id={r.id}
              status={r.status}
              note={r.staff_note}
              quotedAmount={r.quoted}
            />
          </Card>
        ))
      )}
    </>
  );
}
