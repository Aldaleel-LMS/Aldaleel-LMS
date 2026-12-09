import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { courseFormOptions } from "@/lib/admin/queries";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { AdminHeader } from "@/components/admin/ui";
import { CourseTabs } from "@/components/admin/course-tabs";
import { COURSE_TABS, type CourseTab } from "@/lib/admin/course-scope";
import GroupsList from "../../groups/_page";
import PaymentsList from "../../payments/_page";
import QuestionsList from "../../questions/_page";
import ExamsList from "../../exams/_page";
import CertificatesList from "../../certificates/_page";
import RatingsList from "../../ratings/_page";
import {
  CertificationForm,
  CourseForm,
  DeleteButton,
  DeliveryModesForm,
  LessonForm,
  ModuleForm,
  PriceForm,
  PricePublishToggle,
} from "@/components/admin/forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { CertificationBadge } from "@/components/content/certification-badge";

export default async function EditCoursePage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/courses/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const sp = await searchParams;
  const tab: CourseTab = COURSE_TABS.find((x) => x === sp.tab) ?? "details";
  if (tab !== "details") return <CourseSection id={id} locale={locale} tab={tab} sp={sp} />;
  const supabase = await createClient();
  const [t, f, m, format, options, course, modes, prices, modules] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Forms"),
    getTranslations("Catalog.modes"),
    getFormatter(),
    courseFormOptions(l),
    supabase.from("courses").select("*").eq("id", id).maybeSingle(),
    supabase.from("course_delivery_options").select("id, mode").eq("course_id", id),
    supabase.from("course_pricing").select("*").eq("course_id", id).order("created_at", { ascending: false }),
    supabase
      .from("course_modules")
      .select(
        "id, title_ar, title_en, sort_order, lessons(id, title_ar, title_en, type, sort_order, is_free_preview)",
      )
      .eq("course_id", id)
      .order("sort_order"),
  ]);
  if (!course.data) notFound();
  const c = course.data;
  const { data: cert } = c.certification_code
    ? await supabase
        .from("professional_certifications")
        .select("*")
        .eq("code", c.certification_code)
        .maybeSingle()
    : { data: null };
  const modeRows = modes.data ?? [];
  const modeName = (optionId: string | null) => {
    const row = modeRows.find((x) => x.id === optionId);
    return row ? m(row.mode as "in_person") : t("fields.allModes");
  };
  const mods = (modules.data ?? []).map((mod) => ({
    ...mod,
    lessons: [...mod.lessons].sort((a, b) => a.sort_order - b.sort_order),
  }));
  const back = `/${locale}/admin/courses/edit?id=${c.id}`;
  const money = (n: number) => format.number(n, { style: "currency", currency: "LYD" });
  const day = (d: string | null) => (d ? format.dateTime(new Date(d), { dateStyle: "medium" }) : "—");

  return (
    <>
      <AdminHeader title={pick(c, "title", l) ?? ""} />
      <CourseTabs courseId={c.id} active="details" />
      {sp.created ? <Alert tone="success">{f("saved")}</Alert> : null}
      {c.status === "published" ? (
        <Link href={`/courses/view?slug=${c.slug}`} className="text-sm">
          {t("course.viewPublic")}
        </Link>
      ) : null}

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("course.details")}</h2>
        <CourseForm course={c} categories={options.categories} tracks={options.tracks} usedSlugs={options.usedSlugs} />
      </Card>

      {cert ? (
        <Card className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <CertificationBadge code={cert.code} size={48} />
            <div className="flex flex-col">
              <h2 className="text-lg font-bold text-brand">{t("course.certification")}</h2>
              <span className="font-latin text-sm text-muted" dir="ltr">
                {cert.code}
              </span>
            </div>
          </div>
          <p className="text-sm text-muted">{t("course.certificationHint")}</p>
          <CertificationForm cert={cert} />
        </Card>
      ) : null}

      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("course.delivery")}</h2>
        <DeliveryModesForm courseId={c.id} selected={modeRows.map((x) => x.mode)} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("course.pricing")}</h2>
        {prices.data && prices.data.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {prices.data.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="flex flex-col">
                  <span className="font-semibold" dir="ltr">
                    {money(Number(p.amount_lyd))}
                  </span>
                  <span className="text-muted">
                    {modeName(p.delivery_option_id)} · {day(p.valid_from)} – {day(p.valid_to)} ·{" "}
                    {p.is_published ? t("course.published") : t("course.unpublished")}
                  </span>
                </div>
                <div className="flex gap-1">
                  <PricePublishToggle id={p.id} published={p.is_published} />
                  <DeleteButton table="course_pricing" id={p.id} redirectTo={back} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{t("course.noPrices")}</p>
        )}
        <PriceForm courseId={c.id} modes={modeRows} />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-bold text-brand">{t("course.content")}</h2>
        {mods.length === 0 ? <p className="text-sm text-muted">{t("course.noModules")}</p> : null}
        {mods.map((mod) => (
          <section key={mod.id} className="flex flex-col gap-3 rounded-lg border border-line p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-brand">
                {mod.sort_order}. {pick(mod, "title", l)}
              </h3>
              <DeleteButton table="course_modules" id={mod.id} redirectTo={back} />
            </div>
            {mod.lessons.length === 0 ? (
              <p className="text-sm text-muted">{t("course.noLessons")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line text-sm">
                {mod.lessons.map((lesson) => (
                  <li key={lesson.id} className="flex items-center justify-between gap-2 py-1.5">
                    <Link href={`/admin/courses/lesson?id=${c.id}&lessonId=${lesson.id}`}>
                      {lesson.sort_order}. {pick(lesson, "title", l)}
                    </Link>
                    <DeleteButton table="lessons" id={lesson.id} redirectTo={back} />
                  </li>
                ))}
              </ul>
            )}
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-brand">
                {t("course.addLesson")}
              </summary>
              <div className="pt-3">
                <LessonForm moduleId={mod.id} nextOrder={(mod.lessons.at(-1)?.sort_order ?? 0) + 1} />
              </div>
            </details>
          </section>
        ))}
        <ModuleForm courseId={c.id} nextOrder={(mods.at(-1)?.sort_order ?? 0) + 1} />
      </Card>

      <DeleteButton table="courses" id={c.id} redirectTo={`/${locale}/admin/courses`} />
    </>
  );
}

const SECTIONS = {
  groups: GroupsList,
  payments: PaymentsList,
  questions: QuestionsList,
  exams: ExamsList,
  certificates: CertificatesList,
  ratings: RatingsList,
} as const;

/** One of the course's tabs: the matching admin list, filtered to this course. */
async function CourseSection({
  id,
  locale,
  tab,
  sp,
}: {
  id: string;
  locale: string;
  tab: Exclude<CourseTab, "details">;
  sp: Record<string, string | string[] | undefined>;
}) {
  const l = locale as Locale;
  const supabase = await createClient();
  const { data: c } = await supabase
    .from("courses")
    .select("id, title_ar, title_en")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();
  const List = SECTIONS[tab];
  return (
    <>
      <AdminHeader title={pick(c, "title", l) ?? ""} />
      <CourseTabs courseId={c.id} active={tab} />
      <List
        params={Promise.resolve({ locale })}
        searchParams={Promise.resolve({ ...sp, id: undefined, tab: undefined, course: c.id })}
      />
    </>
  );
}
