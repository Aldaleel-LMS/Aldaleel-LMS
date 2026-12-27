import { getTranslations } from "@/lib/runtime/intl-server";
import { Card } from "@/components/ui/card";

const BLOCKS = ["mission", "approach", "standards", "competencies"] as const;
const AUDIENCE = ["i1", "i2", "i3", "i4", "i5", "i6", "i7"] as const;

export async function AboutPlatform() {
  const t = await getTranslations("Site");
  return (
    <section id="about" aria-labelledby="about-title" className="flex scroll-mt-48 lg:scroll-mt-28 flex-col gap-4">
      <h2 id="about-title" className="text-2xl font-bold text-brand">
        {t("aboutTitle")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {BLOCKS.map((k) => (
          <Card key={k} className="flex flex-col gap-2">
            <h3 className="font-bold text-brand">{t(`${k}Title`)}</h3>
            <p className="text-muted">{t(k)}</p>
          </Card>
        ))}
      </div>
      <h3 className="font-bold">{t("audienceTitle")}</h3>
      <ul className="flex flex-wrap gap-2">
        {AUDIENCE.map((i) => (
          <li key={i} className="rounded-full border border-line bg-white px-4 py-1.5">
            {t(`audience.${i}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
