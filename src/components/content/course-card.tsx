import type { Locale } from "@/i18n/routing";
import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/i18n/pick";
import { buttonStyles } from "@/components/ui/button";
import { PlainText } from "@/components/content/plain-text";
import { CourseLogo } from "@/components/content/course-logo";

/**
 * One course record, as every course card and header reads it. Pages select
 * these columns (or a subset) from public.courses; nothing about a course is
 * typed into a page.
 */
export type CourseInfo = {
  id?: string | null;
  slug: string;
  title_ar: string | null;
  title_en: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  audience_ar?: string | null;
  audience_en?: string | null;
  level?: string | null;
  duration_hours?: number | string | null;
};

/** Duration, level and audience, when set. */
async function CourseFacts({ course, locale }: { course: CourseInfo; locale: Locale }) {
  const t = await getTranslations("Catalog");
  const audience = pick(course, "audience", locale);
  if (!course.duration_hours && !course.level && !audience) return null;
  return (
    <dl className="grid gap-1 text-sm">
      {course.duration_hours ? (
        <div className="flex gap-2">
          <dt className="font-semibold">{t("duration")}:</dt>
          <dd>{t("hours", { count: Number(course.duration_hours) })}</dd>
        </div>
      ) : null}
      {course.level ? (
        <div className="flex gap-2">
          <dt className="font-semibold">{t("level")}:</dt>
          <dd>{t(`levels.${course.level}` as "levels.beginner")}</dd>
        </div>
      ) : null}
      {audience ? (
        <div className="flex flex-col gap-0.5">
          <dt className="font-semibold">{t("audience")}:</dt>
          <dd className="line-clamp-3 text-muted">{audience}</dd>
        </div>
      ) : null}
    </dl>
  );
}

/**
 * The course card used wherever courses are listed for visitors (home,
 * catalog): logo and name; choosing it opens the brief in place, with a link
 * to the full course page.
 */
export async function CourseCard({
  course,
  locale,
  headingLevel = 2,
}: {
  course: CourseInfo;
  locale: Locale;
  headingLevel?: 2 | 3;
}) {
  const t = await getTranslations("Catalog");
  const title = pick(course, "title", locale);
  const description = pick(course, "description", locale);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <details className="group rounded-xl border border-line bg-white shadow-sm open:border-brand-2 open:shadow-md">
      <summary className="flex min-h-32 cursor-pointer list-none items-center gap-4 rounded-xl p-4 hover:bg-brand-light [&::-webkit-details-marker]:hidden">
        <CourseLogo id={course.id} slug={course.slug} />
        <Heading className="flex-1 text-center text-base font-bold leading-7 text-brand">{title}</Heading>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180"
        >
          <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        <span className="sr-only">{t("showBrief")}</span>
      </summary>
      <div className="flex flex-col gap-3 border-t border-line px-4 pb-4 pt-3">
        <p className="text-sm font-bold text-brand">{t("brief")}</p>
        {description ? (
          <PlainText text={description} className="text-sm leading-7 text-ink" />
        ) : (
          <p className="text-sm text-muted">{t("noBrief")}</p>
        )}
        <CourseFacts course={course} locale={locale} />
        <Link
          href={`/courses/view?slug=${course.slug}`}
          className={`${buttonStyles.primary} self-start no-underline`}
        >
          {t("courseDetails")}
        </Link>
      </div>
    </details>
  );
}

/**
 * The course header used on every page about one course (public course page,
 * the trainee's course and registration pages): logo, name and, where asked,
 * the brief and facts.
 */
export async function CourseHeader({
  course,
  locale,
  eyebrow,
  brief = false,
  href,
  aside,
}: {
  course: CourseInfo;
  locale: Locale;
  eyebrow?: React.ReactNode;
  /** Show the description and facts under the name. */
  brief?: boolean;
  /** Makes the name a link (e.g. to the public course page). */
  href?: string;
  /** Shown at the end of the title row (status badge, actions). */
  aside?: React.ReactNode;
}) {
  const title = pick(course, "title", locale) ?? "";
  const description = brief ? pick(course, "description", locale) : null;
  return (
    <div className="flex flex-col gap-3">
      {eyebrow ? <div className="text-sm text-muted">{eyebrow}</div> : null}
      <div className="flex flex-wrap items-center gap-4">
        <CourseLogo id={course.id} slug={course.slug} size="lg" />
        <h1 className="min-w-0 flex-1 text-3xl font-bold leading-snug text-brand">
          {href ? (
            <Link href={href} className="no-underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </h1>
        {aside}
      </div>
      {description ? <PlainText text={description} className="max-w-3xl text-muted" /> : null}
      {brief ? <CourseFacts course={course} locale={locale} /> : null}
    </div>
  );
}
