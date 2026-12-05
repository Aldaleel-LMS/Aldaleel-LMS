import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listPublishedCourseOptions } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { CertificationBadge } from "@/components/content/certification-badge";

// The four exam tracks named in the brief. Course details come from the catalog (phase 2).
const TRACKS = [
  { code: "PMP", key: "trackPMP" },
  { code: "CAPM", key: "trackCAPM" },
  { code: "PMI-RMP", key: "trackRMP" },
  { code: "PMI-ACP", key: "trackACP" },
] as const;

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, courses] = await Promise.all([getTranslations("Home"), listPublishedCourseOptions()]);

  return (
    <>
      <section className="bg-brand-deep text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-16 sm:px-6 sm:py-20">
          <span className="text-sm font-medium text-[#C9CBEF]">{t("eyebrow")}</span>
          <h1 className="max-w-3xl text-3xl font-bold leading-snug sm:text-4xl">{t("heroTitle")}</h1>
          <p className="max-w-2xl text-lg text-[#DCDDF2]">{t("heroBody")}</p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-white px-5 font-semibold text-brand no-underline hover:bg-brand-light"
            >
              {t("ctaRegister")}
            </Link>
            <Link
              href="/programs"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#6A6EC4] px-5 font-semibold text-white no-underline hover:bg-white/10 hover:text-white"
            >
              {t("ctaPrograms")}
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-12 sm:px-6">
        <section aria-labelledby="tracks" className="flex flex-col gap-4">
          <h2 id="tracks" className="text-2xl font-bold text-brand">
            {t("tracksTitle")}
          </h2>
          <p className="max-w-3xl text-muted">{t("tracksBody")}</p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRACKS.map((track) => (
              <li key={track.code}>
                <Card className="flex h-full flex-col gap-1">
                  <div className="flex items-center gap-3">
                    <CertificationBadge code={track.code} size={48} />
                    <span className="font-latin text-xl font-semibold text-brand" dir="ltr">
                      {track.code}
                    </span>
                  </div>
                  <span className="text-sm text-muted">{t(track.key)}</span>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="upcoming" className="flex flex-col gap-4">
          <h2 id="upcoming" className="text-2xl font-bold text-brand">
            {t("upcomingTitle")}
          </h2>
          {courses.length === 0 ? (
            <EmptyState>{t("upcomingEmpty")}</EmptyState>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 6).map((c) => (
                <li key={c.id}>
                  <Card className="h-full">
                    <Link
                      href={`/courses/view?slug=${c.slug}`}
                      className="text-lg font-bold text-brand no-underline hover:underline"
                    >
                      {pick(c, "title", locale as Locale)}
                    </Link>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
