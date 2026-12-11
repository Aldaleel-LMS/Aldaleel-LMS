import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { getCourseBySlug } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { setLessonComplete } from "@/lib/learning/actions";
import { getCompleted, getLesson, getOutline, hasCourseAccess } from "@/lib/learning/queries";
import { groupOutline, neighbours } from "@/lib/learning/outline";
import { uuid } from "@/lib/validation/common";
import { LessonBody } from "@/components/learning/lesson-body";
import { LessonNav } from "@/components/learning/lesson-nav";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { CourseName } from "@/components/content/course-logo";

type Props = PageProps<"/[locale]/learn/courses/[slug]/lessons/[lessonId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, lessonId } = await params;
  if (!uuid.safeParse(lessonId).success) return {};
  const lesson = await getLesson(lessonId);
  return { title: lesson ? (pick(lesson, "title", locale as Locale) ?? undefined) : undefined };
}

export default async function LessonPage({ params }: Props) {
  const { locale, slug, lessonId } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/learn/courses/lesson?slug=${slug}&lessonId=${lessonId}`);
  if (!uuid.safeParse(lessonId).success) notFound();
  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const [t, access, outline] = await Promise.all([
    getTranslations("Learning"),
    hasCourseAccess(user, course.id),
    getOutline(course.id),
  ]);
  const modules = groupOutline(outline, l);
  const entry = modules.flatMap((m) => m.lessons).find((x) => x.id === lessonId);
  // The lesson must belong to this course.
  if (!entry) notFound();
  // RLS decides what is readable: a paid lesson comes back empty without access.
  const lesson = await getLesson(lessonId);
  const ids = modules.flatMap((m) => m.lessons.map((x) => x.id));
  const completed = access ? await getCompleted(user.id, ids) : new Set<string>();
  const done = completed.has(lessonId);
  const { prev, next } = neighbours(modules, lessonId);
  const base = `/learn/courses/lesson?slug=${slug}&lessonId=`;
  const canOpen = (id: string | null) =>
    id && (access || modules.some((m) => m.lessons.some((x) => x.id === id && x.free))) ? id : null;
  const prevId = canOpen(prev);
  const nextId = canOpen(next);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href={`/learn/courses/view?slug=${slug}`} className="text-sm">
          <CourseName id={course.id} slug={slug} title={pick(course, "title", l)} />
        </Link>
        <h1 className="text-2xl font-bold text-brand">{entry.title}</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {lesson ? (
            <Card>
              <LessonBody lesson={lesson} locale={l} />
            </Card>
          ) : (
            <Card className="flex flex-col gap-3">
              <h2 className="text-lg font-bold text-brand">{t("lockedTitle")}</h2>
              <p className="text-muted">{t("noAccessBody")}</p>
              <Link href={`/courses/view?slug=${slug}`} className={`${buttonStyles.secondary} self-start`}>
                {t("registerCta")}
              </Link>
            </Card>
          )}
          {lesson && !access ? <p className="text-sm text-muted">{t("previewNote")}</p> : null}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {lesson && access ? (
              <form action={setLessonComplete}>
                <input type="hidden" name="lesson_id" value={lessonId} />
                <input type="hidden" name="done" value={done ? "0" : "1"} />
                <button type="submit" className={done ? buttonStyles.secondary : buttonStyles.primary}>
                  {done ? `✓ ${t("completed")} · ${t("markIncomplete")}` : t("markComplete")}
                </button>
              </form>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {prevId ? (
                <Link href={`${base}${prevId}`} className={buttonStyles.ghost}>
                  {t("prev")}
                </Link>
              ) : null}
              {nextId ? (
                <Link href={`${base}${nextId}`} className={buttonStyles.secondary}>
                  {t("next")}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <LessonNav
            modules={modules}
            currentId={lessonId}
            completed={completed}
            hrefFor={(id, free) => (access || free ? `${base}${id}` : null)}
          />
        </aside>
      </div>
    </>
  );
}
