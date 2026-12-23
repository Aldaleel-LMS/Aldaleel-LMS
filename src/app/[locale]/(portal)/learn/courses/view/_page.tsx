import type { PageProps } from "@/lib/runtime/types";
import { RatingForm } from "@/components/learning/rating-form";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { displayName, requireUser } from "@/lib/auth/dal";
import { getCourseBySlug } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import {
  getCompleted,
  getOutline,
  groupMaterials,
  hasCourseAccess,
  myAttendance,
  myRatableEnrollment,
} from "@/lib/learning/queries";
import { attendanceRate, TRIPOLI } from "@/lib/trainer/stats";
import { StatusBadge } from "@/components/admin/ui";
import { groupOutline, progressPercent } from "@/lib/learning/outline";
import { LessonNav } from "@/components/learning/lesson-nav";
import { ProgressBar } from "@/components/learning/progress-bar";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { CourseHeader } from "@/components/content/course-card";
import { CourseFilesLearn } from "@/components/training-files/learn-files";
import { LearningPathCard } from "@/components/learning/learning-path-card";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/learn/courses/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const course = await getCourseBySlug(slug);
  return { title: course ? (pick(course, "title", locale as Locale) ?? undefined) : undefined };
}

export default async function LearnCoursePage({ params }: PageProps<"/[locale]/learn/courses/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn/courses/view?slug=${slug}`);
  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const [t, tb, tr, access, outline] = await Promise.all([
    getTranslations("Learning"),
    getTranslations("Exams.bloom"),
    getTranslations("Ratings"),
    hasCourseAccess(user, course.id),
    getOutline(course.id),
  ]);
  const modules = groupOutline(outline, l);
  const lessons = modules.flatMap((m) => m.lessons);
  const completed = access
    ? await getCompleted(
        user.id,
        lessons.map((x) => x.id),
      )
    : new Set<string>();
  const percent = progressPercent(completed.size, lessons.length);
  const resume = lessons.find((x) => !completed.has(x.id)) ?? lessons[0];
  const base = `/learn/courses/lesson?slug=${slug}&lessonId=`;
  const [format, ta, materials, marks, ratable] = await Promise.all([
    getFormatter(),
    getTranslations("Trainer.attendance"),
    access ? groupMaterials(course.id) : Promise.resolve([]),
    access ? myAttendance(user.id, course.id) : Promise.resolve([]),
    myRatableEnrollment(user.id, course.id),
  ]);
  const supabase = await createClient();
  const [{ data: pathRows }, { data: bloomRows }] = access
    ? await Promise.all([
        supabase
          .from("enrollments")
          .select("id, learning_path, start_unit, course_groups!inner(course_id)")
          .eq("user_id", user.id)
          .eq("course_groups.course_id", course.id)
          .in("status", ["confirmed", "completed"])
          .limit(1),
        supabase.rpc("my_bloom_performance", { p_course: course.id }),
      ])
    : [{ data: null }, { data: null }];
  const pathEnrollment = pathRows?.[0] ?? null;
  const bloom = bloomRows ?? [];
  const count = (s: string) => marks.filter((m) => m.status === s).length;
  const rate = attendanceRate({ present: count("present"), late: count("late"), absent: count("absent") });

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/learn" className="text-sm">
          {t("back")}
        </Link>
        <CourseHeader course={course} locale={l} brief />
      </div>

      {!access ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-brand">{t("noAccessTitle")}</h2>
          <p className="text-muted">{t("noAccessBody")}</p>
          <Link href={`/courses/view?slug=${slug}`} className={`${buttonStyles.secondary} self-start`}>
            {t("registerCta")}
          </Link>
        </Card>
      ) : lessons.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold">{t("progress", { percent })}</span>
            <span className="text-muted">
              {t("lessonsDone", { done: completed.size, total: lessons.length })}
            </span>
          </div>
          <ProgressBar percent={percent} label={t("progress", { percent })} />
          <div className="flex flex-wrap gap-2">
            {resume ? (
              <Link href={`${base}${resume.id}`} className={buttonStyles.primary}>
                {completed.size === 0 ? t("start") : t("continue")}
              </Link>
            ) : null}
            <Link href="/learn/exams" className={buttonStyles.secondary}>
              {t("myExams")}
            </Link>
          </div>
        </Card>
      ) : null}

      {pathEnrollment ? (
        <Card>
          <LearningPathCard
            enrollmentId={pathEnrollment.id}
            path={pathEnrollment.learning_path}
            startUnit={pathEnrollment.start_unit}
          />
        </Card>
      ) : null}

      {bloom.length > 0 ? (
        <Card className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-brand">{t("path.bloomTitle")}</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {bloom.map((b) => (
              <li key={b.bloom_level} className="flex items-center justify-between gap-3">
                <span className="font-semibold">{tb(b.bloom_level as "remember")}</span>
                <span className="font-latin">
                  {b.correct}/{b.answered} ({Math.round((b.correct / b.answered) * 100)}%)
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("contents")}</h2>
        {lessons.length === 0 ? (
          <EmptyState>{t("noLessons")}</EmptyState>
        ) : (
          <LessonNav
            modules={modules}
            completed={completed}
            hrefFor={(id, free) => (access || free ? `${base}${id}` : null)}
          />
        )}
      </section>

      {access ? (
        <section className="flex flex-col gap-3" aria-labelledby="materials">
          <h2 id="materials" className="text-lg font-bold text-brand">
            {t("materials")}
          </h2>
          {materials.length === 0 ? (
            <EmptyState>{t("noMaterials")}</EmptyState>
          ) : (
            <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white text-sm">
              {materials.map((m) => (
                <li key={m.id} className="flex flex-col p-3">
                  <a href={m.url} target="_blank" rel="noopener noreferrer" className="font-semibold">
                    {pick(m, "title", l)}
                  </a>
                  {pick(m, "description", l) ? (
                    <span className="text-muted">{pick(m, "description", l)}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {access ? (
        <CourseFilesLearn
          courseId={course.id}
          courseTitle={pick(course, "title", l) ?? ""}
          traineeName={displayName(user, l) ?? user.email ?? ""}
        />
      ) : null}

      {access && marks.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="attendance">
          <h2 id="attendance" className="text-lg font-bold text-brand">
            {t("myAttendance")}
          </h2>
          <p className="text-sm text-muted">
            {t("attendanceRate", { rate: rate === null ? "—" : `${rate}%` })}
          </p>
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white text-sm">
            {marks.map((m, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span>
                  {format.dateTime(new Date(m.group_sessions.starts_at), {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: TRIPOLI,
                  })}
                  {pick(m.group_sessions, "title", l) ? ` · ${pick(m.group_sessions, "title", l)}` : ""}
                </span>
                <StatusBadge status={`att_${m.status}`} label={ta(`status.${m.status as "present"}`)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {ratable ? (
        <section
          className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4"
          aria-labelledby="rate"
        >
          <h2 id="rate" className="text-lg font-bold text-brand">
            {tr("rateCourse")}
          </h2>
          <RatingForm enrollmentId={ratable.enrollmentId} current={ratable.rating} />
        </section>
      ) : null}
    </>
  );
}
