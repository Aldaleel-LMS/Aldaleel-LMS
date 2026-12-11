import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getCourseBySlug, getCourseDetails, getOpenGroups } from "@/lib/catalog/queries";
import { getCurrentUser } from "@/lib/auth/dal";
import { CourseGroups } from "@/components/content/course-groups";
import { pick } from "@/lib/i18n/pick";
import { groupOutline } from "@/lib/learning/outline";
import { hasCourseAccess } from "@/lib/learning/queries";
import { buttonStyles } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { PlainText } from "@/components/content/plain-text";
import { InterestForm } from "@/components/content/request-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { CourseLogo } from "@/components/content/course-logo";

export async function generateMetadata({ params }: PageProps<"/[locale]/courses/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) return {};
  return {
    title: pick(course, "title", locale as Locale) ?? undefined,
    description: pick(course, "description", locale as Locale)?.slice(0, 160),
    alternates: { languages: { ar: `/ar/courses/view?slug=${slug}`, en: `/en/courses/view?slug=${slug}` } },
  };
}

export default async function CoursePage({ params }: PageProps<"/[locale]/courses/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  // Both reads start together: each is a round trip to the server.
  const [course, user] = await Promise.all([getCourseBySlug(slug), getCurrentUser()]);
  if (!course) notFound();
  const [t, g, lt, format, details, groups, access] = await Promise.all([
    getTranslations("Catalog"),
    getTranslations("Groups"),
    getTranslations("Learning"),
    getFormatter(),
    getCourseDetails(course.id),
    getOpenGroups(course.id, user?.id ?? null),
    hasCourseAccess(user, course.id),
  ]);
  const nextStart = groups.find((x) => x.starts_on)?.starts_on;
  const modeById = new Map(details.modes.map((m) => [m.id, m.mode]));
  const money = (n: number) => format.number(n, { maximumFractionDigits: 2 });

  const modules = groupOutline(details.outline, l);

  const sections = [
    { key: "description", text: pick(course, "description", l) },
    { key: "audience", text: pick(course, "audience", l) },
    { key: "objectives", text: pick(course, "objectives", l) },
    { key: "prerequisites", text: pick(course, "prerequisites", l) },
  ].filter((s) => s.text);

  return (
    <PageContainer>
      <PageHeader
        eyebrow={<Link href="/courses">{t("programsTitle")}</Link>}
        title={pick(course, "title", l) ?? ""}
        logo={<CourseLogo id={course.id} slug={course.slug} size="lg" />}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          {sections.map((s) => (
            <Card key={s.key} className="flex flex-col gap-2">
              <h2 className="text-lg font-bold text-brand">{t(s.key as "description")}</h2>
              <PlainText text={s.text} />
            </Card>
          ))}
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-brand">{t("curriculum")}</h2>
            {modules.length === 0 ? (
              <EmptyState>{t("noCurriculum")}</EmptyState>
            ) : (
              <ol className="flex flex-col gap-4">
                {modules.map((m, i) => (
                  <li key={m.id} className="flex flex-col gap-2">
                    <h3 className="font-semibold">
                      <span className="font-latin text-muted">{i + 1}.</span> {m.title}
                    </h3>
                    <ul className="flex flex-col divide-y divide-line rounded-lg border border-line text-sm">
                      {m.lessons.map((ls) => (
                        <li
                          key={ls.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                        >
                          {ls.free ? (
                            <Link href={`/courses/preview?slug=${slug}&lessonId=${ls.id}`}>{ls.title}</Link>
                          ) : (
                            <span>{ls.title}</span>
                          )}
                          <span className="flex items-center gap-2 text-xs text-muted">
                            {ls.type ? t(`lessonTypes.${ls.type}` as "lessonTypes.video") : null}
                            {ls.duration ? <span>· {t("minutes", { count: ls.duration })}</span> : null}
                            {ls.free ? (
                              <span className="rounded-full bg-teal-light px-2 py-0.5 text-[#0B6466]">
                                {t("freePreview")}
                              </span>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <aside className="flex flex-col gap-6">
          {access ? (
            <Link href={`/learn/courses/view?slug=${slug}`} className={buttonStyles.primary}>
              {lt("openCourse")}
            </Link>
          ) : null}
          <Card className="flex flex-col gap-3">
            <dl className="flex flex-col gap-3 text-sm">
              {course.level ? (
                <div>
                  <dt className="text-muted">{t("level")}</dt>
                  <dd className="font-semibold">{t(`levels.${course.level}` as "levels.beginner")}</dd>
                </div>
              ) : null}
              {course.duration_hours ? (
                <div>
                  <dt className="text-muted">{t("duration")}</dt>
                  <dd className="font-semibold">{t("hours", { count: Number(course.duration_hours) })}</dd>
                </div>
              ) : null}
              {details.modes.length > 0 ? (
                <div>
                  <dt className="text-muted">{t("deliveryModes")}</dt>
                  <dd className="flex flex-wrap gap-2 pt-1">
                    {details.modes.map((m) => (
                      <span key={m.id} className="rounded-full bg-brand-light px-2 py-0.5 text-brand-deep">
                        {t(`modes.${m.mode}` as "modes.in_person")}
                      </span>
                    ))}
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="text-muted">{t("price")}</dt>
                <dd data-testid="course-price">
                  {details.prices.length === 0 ? (
                    <span className="text-muted">{t("priceOnRequest")}</span>
                  ) : (
                    <ul className="flex flex-col gap-1 font-semibold">
                      {details.prices.map((p) => {
                        const mode = p.delivery_option_id ? modeById.get(p.delivery_option_id) : null;
                        return (
                          <li key={p.id}>
                            {mode
                              ? t("priceForMode", {
                                  mode: t(`modes.${mode}` as "modes.in_person"),
                                  amount: money(Number(p.amount_lyd)),
                                })
                              : t("priceValue", { amount: money(Number(p.amount_lyd)) })}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-muted">{t("schedule")}</dt>
                <dd className={nextStart ? "font-semibold" : "text-muted"}>
                  {nextStart ? (
                    <a href="#groups">
                      {g("starts", { date: format.dateTime(new Date(nextStart), { dateStyle: "medium" }) })}
                    </a>
                  ) : (
                    t("noSchedule")
                  )}
                </dd>
              </div>
            </dl>
          </Card>
          <CourseGroups
            groups={groups}
            modeById={modeById}
            signedIn={Boolean(user)}
            back={`/${locale}/courses/view?slug=${slug}`}
          />
          <Card className="flex flex-col gap-3" id="interest">
            <h2 className="text-lg font-bold text-brand">{t("interestTitle")}</h2>
            <p className="text-sm text-muted">{t("interestBody")}</p>
            <InterestForm courseId={course.id} modes={details.modes.map((m) => m.mode)} />
          </Card>
        </aside>
      </div>
    </PageContainer>
  );
}
