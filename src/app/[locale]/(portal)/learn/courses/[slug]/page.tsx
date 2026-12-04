import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { getCourseBySlug } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { getCompleted, getOutline, hasCourseAccess } from "@/lib/learning/queries";
import { groupOutline, progressPercent } from "@/lib/learning/outline";
import { LessonNav } from "@/components/learning/lesson-nav";
import { ProgressBar } from "@/components/learning/progress-bar";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";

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
  const user = await requireUser(l, `/${locale}/learn/courses/${slug}`);
  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const [t, access, outline] = await Promise.all([
    getTranslations("Learning"),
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
  const base = `/learn/courses/${slug}/lessons`;

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/learn" className="text-sm">
          {t("back")}
        </Link>
        <h1 className="text-2xl font-bold text-brand">{pick(course, "title", l)}</h1>
      </div>

      {!access ? (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-brand">{t("noAccessTitle")}</h2>
          <p className="text-muted">{t("noAccessBody")}</p>
          <Link href={`/courses/${slug}`} className={`${buttonStyles.secondary} self-start`}>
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
              <Link href={`${base}/${resume.id}`} className={buttonStyles.primary}>
                {completed.size === 0 ? t("start") : t("continue")}
              </Link>
            ) : null}
            <Link href="/learn/exams" className={buttonStyles.secondary}>
              {t("myExams")}
            </Link>
          </div>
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
            hrefFor={(id, free) => (access || free ? `${base}/${id}` : null)}
          />
        )}
      </section>
    </>
  );
}
