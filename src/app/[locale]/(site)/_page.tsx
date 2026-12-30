import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon";
import { getPublicSettings, searchCourses } from "@/lib/catalog/queries";
import { CourseCard } from "@/components/content/course-card";
import { pick } from "@/lib/i18n/pick";
import { AtpSection } from "@/components/content/atp-section";
import { AboutPlatform } from "@/components/content/about-platform";
import { InterestSection } from "@/components/content/interest-section";
import { TestimonialsSection } from "@/components/content/testimonials-section";
import { FaqList } from "@/components/content/faq-list";
import { PlainText } from "@/components/content/plain-text";
import { controlValue, type ControlKey } from "@/lib/site/appearance";
import { atpIsActive } from "@/lib/site/content";

const STEPS = ["i1", "i2", "i3", "i4", "i5"] as const;
const INCLUDES = [
  ["i1", "video"],
  ["i2", "play"],
  ["i3", "file"],
  ["i4", "pencil"],
  ["i5", "exam"],
  ["i7", "people"],
  ["i8", "certificate"],
] as const;

const heading = "text-2xl font-bold text-brand";
const cta = "inline-flex min-h-11 items-center justify-center rounded-full px-6 font-bold";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, s, catalog, settings] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Site"),
    searchCourses({}),
    getPublicSettings(),
  ]);
  const value = (key: string) => {
    const row = settings.get(key);
    return row ? pick(row, "value", l) : null;
  };
  const shown = (key: ControlKey) => controlValue(key, settings.get(key)?.value_ar) === "on";
  const freeContent = value("page.free_content");

  return (
    <>
      <section className="bg-[radial-gradient(circle_at_50%_0,color-mix(in_srgb,var(--color-brand)_55%,var(--color-brand-deep)),var(--color-brand-deep)_70%)] text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex max-w-3xl flex-col gap-5">
            <span className="font-medium text-[#8cc5ff]">{t("eyebrow")}</span>
            <h1 className="text-3xl font-bold leading-snug sm:text-4xl">{t("heroTitle")}</h1>
            <p className="text-lg text-[#d7e2ef]">{t("heroBody")}</p>
            {atpIsActive() ? (
              <Link
                href="/about#atp"
                className="self-start font-semibold text-white underline hover:text-white"
              >
                {s("atpTitle")}
              </Link>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <Link
                href="/courses"
                className={`${cta} bg-accent text-white no-underline hover:text-white hover:brightness-110`}
              >
                {s("explore")}
              </Link>
              {shown("home.interest") ? (
                <a
                  href="#register"
                  className={`${cta} border border-white/65 text-white no-underline hover:bg-white/10 hover:text-white`}
                >
                  {s("interestCta")}
                </a>
              ) : null}
              <Link href="/auth/register" className={`${cta} text-white underline hover:text-white`}>
                {t("ctaRegister")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-6xl flex-col gap-14 px-4 py-12 sm:px-6">
        {shown("home.atp") ? <AtpSection /> : null}
        {shown("home.courses") && catalog.length > 0 ? (
          <section aria-labelledby="home-courses" className="flex flex-col gap-4">
            <h2 id="home-courses" className={heading}>
              {s("heroPanel")}
            </h2>
            <ol className="flex flex-wrap items-start justify-center gap-4">
              {catalog.map((c) => (
                <li key={c.id} className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]">
                  <CourseCard course={c} locale={l} headingLevel={3} />
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {shown("home.about") ? <AboutPlatform /> : null}

        {shown("home.interest") ? <InterestSection /> : null}

        {shown("home.steps") ? (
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
        ) : null}

        {shown("home.includes") ? (
          <section aria-labelledby="includes" className="flex flex-col gap-4">
            <h2 id="includes" className={heading}>
              {s("includesTitle")}
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {INCLUDES.map(([i, icon]) => (
                <li key={i}>
                  <Card className="flex h-full items-center gap-3">
                    <IconTile name={icon} />
                    <span>{s(`includes.${i}`)}</span>
                  </Card>
                </li>
              ))}
            </ul>
            <p className="text-muted">{s("includesNote")}</p>
          </section>
        ) : null}

        {shown("home.free") ? (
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
        ) : null}

        {shown("home.testimonials") ? <TestimonialsSection /> : null}

        {shown("home.faq") ? (
          <section aria-labelledby="home-faq" className="flex flex-col gap-4">
            <h2 id="home-faq" className={heading}>
              {s("faqTitle")}
            </h2>
            <FaqList />
          </section>
        ) : null}
      </div>
    </>
  );
}
