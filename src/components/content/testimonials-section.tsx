import { getLocale, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { Card } from "@/components/ui/card";

/** Only ratings the trainee agreed to publish and an admin approved; hidden when none. */
export async function TestimonialsSection() {
  const [locale, t, supabase] = await Promise.all([getLocale(), getTranslations("Site"), createClient()]);
  const l = locale as Locale;
  const { data } = await supabase.rpc("published_testimonials");
  if (!data?.length) return null;
  return (
    <section aria-labelledby="testimonials" className="flex flex-col gap-4">
      <h2 id="testimonials" className="text-2xl font-bold text-brand">
        {t("testimonialsTitle")}
      </h2>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.map((row, i) => (
          <li key={i}>
            <Card className="flex h-full flex-col gap-2">
              <p role="img" aria-label={t("ratingOf", { rating: row.rating })} className="text-gold">
                {"★".repeat(row.rating)}
              </p>
              <p className="whitespace-pre-line">{row.comment}</p>
              <p className="mt-auto text-sm text-muted">
                {pick(row, "name", l) || t("anonymous")} · {pick(row, "course", l)}
              </p>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
