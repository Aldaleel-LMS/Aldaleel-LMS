import { getLocale, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { safeHttpsUrl } from "@/lib/site/content";
import { Card } from "@/components/ui/card";

const DETAILS = ["certifications", "qualifications", "experience", "expertise"] as const;

/** Hidden until an admin publishes a trainer. */
export async function TrainersSection() {
  const [locale, t, supabase] = await Promise.all([getLocale(), getTranslations("Site"), createClient()]);
  const l = locale as Locale;
  const { data } = await supabase
    .from("trainer_profiles")
    .select("*")
    .eq("is_published", true)
    .order("sort_order")
    .order("created_at");
  if (!data?.length) return null;
  return (
    <section aria-labelledby="trainers" className="flex flex-col gap-4">
      <h2 id="trainers" className="text-2xl font-bold text-brand">
        {t("trainersTitle")}
      </h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {data.map((row) => {
          const photo = safeHttpsUrl(row.photo_url);
          return (
            <li key={row.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-center gap-4">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="" width={80} height={80} className="size-20 rounded-full object-cover" />
                  ) : null}
                  <div>
                    <h3 className="text-lg font-bold">{pick(row, "name", l)}</h3>
                    <p className="text-muted">{pick(row, "title", l)}</p>
                  </div>
                </div>
                {DETAILS.map((field) => {
                  const text = pick(row, field, l);
                  return text ? (
                    <div key={field}>
                      <h4 className="font-semibold">{t(`trainer.${field}`)}</h4>
                      <p className="whitespace-pre-line text-muted">{text}</p>
                    </div>
                  ) : null;
                })}
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
