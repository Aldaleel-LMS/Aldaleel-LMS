import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import { Card } from "@/components/ui/card";
import { CourseInterestForm } from "@/components/content/request-forms";
import { ScrollToHash } from "@/components/content/scroll-to-hash";
import { listPublishedCourseOptions } from "@/lib/catalog/queries";
import { getLocale, getTranslations } from "@/lib/runtime/intl-server";

export async function InterestSection({ course }: { course?: string }) {
  const [t, locale, found] = await Promise.all([
    getTranslations("Site"),
    getLocale(),
    listPublishedCourseOptions(),
  ]);
  const courses = found.map((c) => ({ value: c.slug, label: pick(c, "title", locale as Locale) ?? c.slug }));
  return (
    <section id="register" aria-labelledby="register-title" className="flex scroll-mt-48 lg:scroll-mt-28 flex-col gap-4">
      <ScrollToHash id="register" />
      <h2 id="register-title" className="text-2xl font-bold text-brand">
        {t("formTitle")}
      </h2>
      <p className="max-w-3xl text-muted">{t("formBody")}</p>
      <Card className="max-w-3xl">
        <CourseInterestForm courses={courses} course={course} />
      </Card>
    </section>
  );
}
