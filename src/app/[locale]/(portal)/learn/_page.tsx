import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { isoToLibyaLocal } from "@/lib/validation/enrollment";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseName } from "@/components/content/course-logo";
import { TraineeTabs } from "@/components/exams/trainee-tabs";
import { userCode } from "@/lib/admin/user-code";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainee" });
  return { title: t("title") };
}

/** The trainee's dashboard: the courses they are registered in. */
export default async function TraineePage({ params }: PageProps<"/[locale]/learn">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn`);
  const [t, supabase] = await Promise.all([getTranslations("Trainee"), createClient()]);
  const [{ data: enrollments }, { data: exams }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("expires_at, trainee_code, reg_no, course_groups(course_id)")
      .eq("user_id", user.id)
      .in("status", ["confirmed", "completed"]),
    supabase.rpc("my_exams"),
  ]);
  // Registered courses, plus any course with an exam open to this person (managers try exams this way).
  const ids = [
    ...new Set([
      ...(enrollments ?? []).flatMap((e) => (e.course_groups ? [e.course_groups.course_id] : [])),
      ...(exams ?? []).map((x) => x.course_id),
    ]),
  ];
  const { data: courses } = ids.length
    ? await supabase.from("courses").select("id, title_ar, title_en").in("id", ids).order("sort_order")
    : { data: [] };

  // The latest end date among the registrations of each course.
  const until = new Map<string, string>();
  const codes = new Map(
    (enrollments ?? []).flatMap((e) => (e.course_groups ? [[e.course_groups.course_id, e.reg_no ?? e.trainee_code] as const] : [])),
  );
  for (const e of enrollments ?? []) {
    const id = e.course_groups?.course_id;
    if (id && e.expires_at && e.expires_at > (until.get(id) ?? "")) until.set(id, e.expires_at);
  }
  const now = new Date().toISOString();

  const name = user.profile ? pick(user.profile, "full_name", l) : null;

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("title")}</h1>
      <p className="text-lg">{name ? t("welcome", { name }) : t("welcomeNoName")}</p>
      {user.profile ? (
        <p className="text-sm text-muted">
          {t("userId")}: <bdi dir="ltr">{userCode(user.profile.user_no)}</bdi>
        </p>
      ) : null}
      <TraineeTabs />
      {(courses ?? []).length === 0 ? (
        <EmptyState>{t("noCourses")}</EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {(courses ?? []).map((c) => (
            <li key={c.id}>
              <Link
                href={`/learn/course?id=${c.id}`}
                className="flex h-full flex-col gap-3 rounded-xl border border-line bg-white p-5 no-underline hover:border-brand-2"
              >
                <span className="font-semibold text-brand">
                  <CourseName id={c.id} title={pick(c, "title", l) ?? ""} />
                </span>
                {codes.has(c.id) ? (
                  <span className="text-sm font-semibold">
                    {t("regNo")}: <bdi dir="ltr">{codes.get(c.id)}</bdi>
                  </span>
                ) : null}
                <span className="text-sm text-muted">
                  {t("examCount", { count: (exams ?? []).filter((x) => x.course_id === c.id).length })}
                </span>
                {until.has(c.id) ? (
                  <span className={`text-sm ${until.get(c.id)! < now ? "font-semibold text-danger" : "text-muted"}`}>
                    {t(until.get(c.id)! < now ? "ended" : "until", { date: isoToLibyaLocal(until.get(c.id)!).slice(0, 10) })}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
