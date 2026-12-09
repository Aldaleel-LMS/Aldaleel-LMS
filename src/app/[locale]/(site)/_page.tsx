import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui/card";
import { getPublicSettings, listPublishedCourseOptions } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { AtpSection } from "@/components/content/atp-section";
import { AboutPlatform } from "@/components/content/about-platform";
import { InterestSection } from "@/components/content/interest-section";
import { TrainersSection } from "@/components/content/trainers-section";
import { TestimonialsSection } from "@/components/content/testimonials-section";
import { FaqList } from "@/components/content/faq-list";
import { PlainText } from "@/components/content/plain-text";
import { atpIsActive } from "@/lib/site/content";
import { COURSE_DEFINITIONS } from "@/lib/admin/course-definitions";

const STEPS = ["i1", "i2", "i3", "i4", "i5"] as const;
const INCLUDES = [
  ["i1", "🎥"],
  ["i2", "▶️"],
  ["i3", "📄"],
  ["i4", "✏️"],
  ["i5", "📝"],
  ["i6", "📊"],
  ["i7", "🧑‍🏫"],
  ["i8", "🎓"],
] as const;

const heading = "text-2xl font-bold text-brand";
const cta = "inline-flex min-h-11 items-center justify-center rounded-lg px-5 font-semibold";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, s, courses, settings] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Site"),
    listPublishedCourseOptions(),
    getPublicSettings(),
  ]);
  const value = (key: string) => {
    const row = settings.get(key);
    return row ? pick(row, "value", l) : null;
  };
  const freeContent = value("page.free_content");
  const publishedSlugs = new Set(courses.map((c) => c.slug));

  return (
    <>
      <section className="bg-brand-deep text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[3fr_2fr]">
          <div className="flex flex-col gap-5">
            <span className="font-medium text-[#C9CBEF]">{t("eyebrow")}</span>
            <h1 className="text-3xl font-bold leading-snug sm:text-4xl">{t("heroTitle")}</h1>
            <p className="text-lg text-[#DCDDF2]">{t("heroBody")}</p>
            {atpIsActive() ? (
              <Link href="/atp" className="self-start font-semibold text-white underline hover:text-white">
                {s("atpTitle")}
              </Link>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <Link
                href="/courses"
                className={`${cta} bg-white text-brand no-underline hover:bg-brand-light`}
              >
                {s("explore")}
              </Link>
              <a
                href="#register"
                className={`${cta} border border-[#8A8ED8] text-white no-underline hover:bg-white/10 hover:text-white`}
              >
                {s("interestCta")}
              </a>
              <Link href="/auth/register" className={`${cta} text-white underline hover:text-white`}>
                {t("ctaRegister")}
              </Link>
            </div>
          </div>
          <div className="rounded-2xl bg-white p-5 text-ink">
            <p className="mb-3 font-bold text-brand">{s("heroPanel")}</p>
            <ul className="flex flex-col gap-2">
              {COURSE_DEFINITIONS.map((d, i) => {
                const body = (
                  <>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-light font-latin font-semibold text-brand">
                      {i + 1}
                    </span>
                    <span className="font-semibold text-brand">{pick(d, "title", l)}</span>
                  </>
                );
                const row =
                  "flex items-center gap-3 rounded-lg border border-line p-3 text-ink no-underline hover:bg-brand-light";
                return (
                  <li key={d.slug}>
                    {publishedSlugs.has(d.slug) ? (
                      <Link href={`/courses/view?slug=${d.slug}`} className={row}>
                        {body}
                      </Link>
                    ) : (
                      <a href="#register" className={row}>
                        {body}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-6xl flex-col gap-14 px-4 py-12 sm:px-6">
        <AtpSection />
        <AboutPlatform />

        {courses.length > 0 ? (
          <section aria-labelledby="upcoming" className="flex flex-col gap-4">
            <h2 id="upcoming" className={heading}>
              {t("upcomingTitle")}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Card className="h-full">
                    <Link
                      href={`/courses/view?slug=${c.slug}`}
                      className="text-lg font-bold text-brand no-underline hover:underline"
                    >
                      {pick(c, "title", l)}
                    </Link>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <InterestSection />

        <section aria-labelledby="how" className="flex flex-col gap-4">
          <h2 id="how" className={heading}>
            {s("stepsTitle")}
          </h2>
          <p className="text-muted">{s("stepsLine")}</p>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((i, n) => (
              <li key={i}>
                <Card className="flex h-full flex-col gap-2">
                  <span className="flex size-9 items-center justify-center rounded-full bg-brand font-latin font-bold text-white">
                    {n + 1}
                  </span>
                  <h3 className="font-bold">{s(`steps.${i}.t`)}</h3>
                  <p className="text-muted">{s(`steps.${i}.b`)}</p>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="includes" className="flex flex-col gap-4">
          <h2 id="includes" className={heading}>
            {s("includesTitle")}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INCLUDES.map(([i, icon]) => (
              <li key={i}>
                <Card className="flex h-full items-center gap-3">
                  <span aria-hidden="true" className="text-2xl">
                    {icon}
                  </span>
                  <span>{s(`includes.${i}`)}</span>
                </Card>
              </li>
            ))}
          </ul>
          <p className="text-muted">{s("includesNote")}</p>
        </section>

        <section aria-labelledby="free" className="flex flex-col gap-4">
          <h2 id="free" className={heading}>
            {s("freeTitle")}
          </h2>
          <Card className="flex flex-col gap-3">
            {freeContent ? <PlainText text={freeContent} /> : <p>{s("freeIntro")}</p>}
            <Link
              href="/free"
              className={`${cta} self-start bg-brand text-white no-underline hover:text-white`}
            >
              {s("freeStart")}
            </Link>
            <Link href="/knowledge" className="self-start font-semibold">
              {s("freeKnowledge")}
            </Link>
          </Card>
        </section>

        <TrainersSection />
        <TestimonialsSection />

        <section aria-labelledby="home-faq" className="flex flex-col gap-4">
          <h2 id="home-faq" className={heading}>
            {s("faqTitle")}
          </h2>
          <FaqList />
        </section>
      </div>
    </>
  );
}
