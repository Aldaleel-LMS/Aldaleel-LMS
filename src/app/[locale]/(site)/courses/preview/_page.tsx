import type { PageProps } from "@/lib/runtime/types";
import { ProtectContent } from "@/components/learning/protect-content";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getCourseBySlug } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { getLesson, getOutline } from "@/lib/learning/queries";
import { groupOutline } from "@/lib/learning/outline";
import { uuid } from "@/lib/validation/common";
import { LessonBody } from "@/components/learning/lesson-body";
import { LessonNav } from "@/components/learning/lesson-nav";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { CourseName } from "@/components/content/course-logo";

type Props = PageProps<"/[locale]/courses/[slug]/preview/[lessonId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, lessonId } = await params;
  if (!uuid.safeParse(lessonId).success) return {};
  const lesson = await getLesson(lessonId);
  if (!lesson?.is_free_preview) return {};
  return { title: pick(lesson, "title", locale as Locale) ?? undefined };
}

/** A free-preview lesson, open to every visitor. Paid lessons are not readable here (RLS). */
export default async function PreviewPage({ params }: Props) {
  const { locale, slug, lessonId } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  if (!uuid.safeParse(lessonId).success) notFound();
  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const [t, outline] = await Promise.all([getTranslations("Learning"), getOutline(course.id)]);
  const modules = groupOutline(outline, l);
  const entry = modules.flatMap((m) => m.lessons).find((x) => x.id === lessonId);
  if (!entry?.free) notFound();
  const lesson = await getLesson(lessonId);
  if (!lesson) notFound();

  return (
    <PageContainer>
      <ProtectContent />
      <PageHeader
        eyebrow={
          <Link href={`/courses/view?slug=${slug}`}>
            <CourseName id={course.id} slug={course.slug} title={pick(course, "title", l)} />
          </Link>
        }
        title={entry.title}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <LessonBody lesson={lesson} locale={l} />
          </Card>
          <Card className="flex flex-col gap-3 bg-brand-light">
            <p>{t("previewNote")}</p>
            <Link href={`/courses/view?slug=${slug}`} className={`${buttonStyles.primary} self-start`}>
              {t("registerCta")}
            </Link>
          </Card>
        </div>
        <aside className="lg:self-start">
          <LessonNav
            modules={modules}
            currentId={lessonId}
            completed={new Set()}
            hrefFor={(id, free) => (free ? `/courses/preview?slug=${slug}&lessonId=${id}` : null)}
          />
        </aside>
      </div>
    </PageContainer>
  );
}
