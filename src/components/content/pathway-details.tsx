import { getTranslations } from "@/lib/runtime/intl-server";
import { Card } from "@/components/ui/card";
import { FaqList } from "@/components/content/faq-list";
import { InterestSection } from "@/components/content/interest-section";
import type { PathwayCode } from "@/lib/site/content";

// Duration, format and fees are not confirmed yet, so they are never stated here.
const PENDING = ["content", "delivery", "duration", "trainingFormat", "price"] as const;

export async function PathwayDetails({ code }: { code: PathwayCode }) {
  const t = await getTranslations("Site");
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="flex flex-col gap-2">
          <h2 className="font-bold text-brand">{t("overview")}</h2>
          <p>{t(`pathways.${code}.summary`)}</p>
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="font-bold text-brand">{t("forWhom")}</h2>
          <p>{t(`pathways.${code}.audience`)}</p>
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="font-bold text-brand">{t("eligibility")}</h2>
          <p>{t("eligibilityText")}</p>
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="font-bold text-brand">{t("objectives")}</h2>
          <ul className="list-disc ps-5">
            {(["i1", "i2", "i3"] as const).map((i) => (
              <li key={i}>{t(`pathways.${code}.outcomes.${i}`)}</li>
            ))}
          </ul>
        </Card>
        {PENDING.map((k) => (
          <Card key={k} className="flex flex-col gap-2">
            <h2 className="font-bold text-brand">{t(k)}</h2>
            <p className="text-muted">{t("tba")}</p>
          </Card>
        ))}
      </div>
      <section aria-labelledby="pathway-faq" className="flex flex-col gap-4">
        <h2 id="pathway-faq" className="text-2xl font-bold text-brand">
          {t("faqTitle")}
        </h2>
        <FaqList />
      </section>
      <InterestSection pathway={code} />
    </>
  );
}
