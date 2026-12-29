import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { uuid } from "@/lib/validation/common";
import { AdminHeader } from "@/components/admin/ui";
import { CourseTabs } from "@/components/admin/course-tabs";
import { COURSE_TABS, type CourseTab } from "@/lib/admin/course-scope";
import QuestionsList from "../../questions/_page";
import ExamsList from "../../exams/_page";
import {
  CourseForm,
  CourseImageForm,
  DeleteCourseForm,
  DeliveryModesForm,
  ModuleForm,
  PaymentSplitForm,
  PriceForm,
  PriceMenu,
} from "@/components/admin/forms";
import { UnitSection } from "@/components/admin/course-content";
import { Card } from "@/components/ui/card";
import { CourseFilesAdmin } from "@/components/training-files/admin-files";
import { CourseLogo } from "@/components/content/course-logo";
import { CourseStudents } from "@/components/admin/course-students";
import { CourseGroups } from "@/components/admin/course-groups";
import { TrainerCourseSection } from "@/components/portal/trainer-inbox";
import { getCurrentUser } from "@/lib/auth/dal";

export default async function EditCoursePage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/courses/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const l = locale as Locale;
  const sp = await searchParams;
  // Course settings, trainees and groups are the administration's; the content is the trainer's.
  const roles = (await getCurrentUser())?.roles ?? [];
  const isAdmin = roles.includes("admin");
  const tab: CourseTab = COURSE_TABS.find((x) => x === sp.tab) ?? (roles.includes("trainer") ? "content" : "details");
  if (!isAdmin && tab === "details") notFound();
  if (isAdmin && tab === "certificates") notFound();
  if (tab !== "details" && tab !== "content")
    return <CourseSection id={id} locale={locale} tab={tab} sp={sp} />;
  const supabase = await createClient();
  const [t, m, format, course, modes, prices, modules] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Catalog.modes"),
    getFormatter(),
    supabase.from("courses").select("*").eq("id", id).maybeSingle(),
    supabase.from("course_delivery_options").select("id, mode").eq("course_id", id),
    supabase.from("course_pricing").select("*").eq("course_id", id).order("created_at", { ascending: false }),
    supabase
      .from("course_modules")
      .select(
        "id, title_ar, title_en, sort_order, lessons(id, title_ar, title_en, sort_order, is_hidden, lesson_resources(id))",
      )
      .eq("course_id", id)
      .order("sort_order"),
  ]);
  if (!course.data) notFound();
  const c = course.data;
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
      <AdminHeader
        title={pick(c, "title", l) ?? ""}
        logo={<CourseLogo id={c.id} slug={c.slug} size="md" />}
      />
      <CourseTabs courseId={c.id} active={tab === "content" ? "content" : "details"} />
      {tab === "details" ? (
        <>
          {c.status === "published" ? (
            <Link href={`/courses/view?slug=${c.slug}`} className="text-sm">
              {t("course.viewPublic")}
            </Link>
          ) : null}

          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-brand">{t("course.details")}</h2>
            <CourseImageForm courseId={c.id} path={c.logo_path} />
            <CourseForm course={c} />
          </Card>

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
                    <PriceMenu
                      id={p.id}
                      published={p.is_published}
                      redirectTo={`/${locale}/admin/courses/edit?id=${c.id}&tab=details`}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{t("course.noPrices")}</p>
            )}
            <PriceForm courseId={c.id} modes={modeRows} />
            <PaymentSplitForm courseId={c.id} percent={c.first_payment_percent} />
          </Card>

          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-brand">{t("course.delete")}</h2>
            <DeleteCourseForm id={c.id} />
          </Card>
        </>
      ) : (
        <>
          <Card className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-brand">{t("course.content")}</h2>
            {mods.length === 0 ? <p className="text-sm text-muted">{t("course.noModules")}</p> : null}
            {mods.map((mod, i) => (
              <UnitSection
                key={mod.id}
                courseId={c.id}
                unit={mod}
                number={i + 1}
                title={pick(mod, "title", l) ?? ""}
                previous={mods[i - 1]}
                next={mods[i + 1]}
                back={back}
                lessons={mod.lessons.map((x) => ({
                  id: x.id,
                  sort_order: x.sort_order,
                  is_hidden: x.is_hidden,
                  title: pick(x, "title", l) ?? "",
                  videos: x.lesson_resources.length,
                }))}
              />
            ))}
            <ModuleForm courseId={c.id} nextOrder={(mods.at(-1)?.sort_order ?? 0) + 1} />
          </Card>
        </>
      )}
    </>
  );
}

const SECTIONS = {
  questions: QuestionsList,
  exams: ExamsList,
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
  tab: Exclude<CourseTab, "details" | "content">;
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
  if (tab === "files") {
    return (
      <>
        <AdminHeader title={pick(c, "title", l) ?? ""} logo={<CourseLogo id={c.id} size="md" />} />
        <CourseTabs courseId={c.id} active={tab} />
        <CourseFilesAdmin courseId={c.id} />
      </>
    );
  }
  if (tab === "groups" || tab === "students" || tab === "certificates") {
    if (!(await getCurrentUser())?.roles.includes("admin")) {
      return (
        <>
          <AdminHeader title={pick(c, "title", l) ?? ""} logo={<CourseLogo id={c.id} size="md" />} />
          <CourseTabs courseId={c.id} active={tab} />
          <TrainerCourseSection courseId={c.id} tab={tab} />
        </>
      );
    }
  }
  if (tab === "certificates") notFound();
  if (tab === "groups") {
    return (
      <>
        <AdminHeader title={pick(c, "title", l) ?? ""} logo={<CourseLogo id={c.id} size="md" />} />
        <CourseTabs courseId={c.id} active={tab} />
        <CourseGroups courseId={c.id} />
      </>
    );
  }
  if (tab === "students") {
    return (
      <>
        <AdminHeader title={pick(c, "title", l) ?? ""} logo={<CourseLogo id={c.id} size="md" />} />
        <CourseTabs courseId={c.id} active={tab} />
        <CourseStudents courseId={c.id} locale={l} />
      </>
    );
  }
  const List = SECTIONS[tab];
  return (
    <>
      <AdminHeader title={pick(c, "title", l) ?? ""} logo={<CourseLogo id={c.id} size="md" />} />
      <CourseTabs courseId={c.id} active={tab} />
      <List
        params={Promise.resolve({ locale })}
        searchParams={Promise.resolve({ ...sp, id: undefined, tab: undefined, course: c.id, embed: "1" })}
      />
    </>
  );
}
