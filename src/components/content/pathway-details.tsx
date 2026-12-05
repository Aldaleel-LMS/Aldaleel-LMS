import { getTranslations } from "@/lib/runtime/intl-server";
import { Card } from "@/components/ui/card";
import { FaqList } from "@/components/content/faq-list";
import { InterestSection } from "@/components/content/interest-section";
import { PlainText } from "@/components/content/plain-text";
import type { PathwayCode } from "@/lib/site/content";
import { pathwayOverrides, toLines } from "@/lib/site/pathway-content";

// Not confirmed until staff write them, so nothing is stated by default.
const PENDING = ["content", "delivery", "duration", "trainingFormat", "price"] as const;

export async function PathwayDetails({ code }: { code: PathwayCode }) {
  const [t, own] = await Promise.all([getTranslations("Site"), pathwayOverrides()]);
  const outcomes = own(code, "outcomes");
  const items = outcomes
    ? toLines(outcomes)
    : (["i1", "i2", "i3"] as const).map((i) => t(`pathways.${code}.outcomes.${i}`));
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="flex flex-col gap-2">
          <h2 className="font-bold text-brand">{t("overview")}</h2>
          <PlainText text={own(code, "summary") ?? t(`pathways.${code}.summary`)} />
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="font-bold text-brand">{t("forWhom")}</h2>
          <PlainText text={own(code, "audience") ?? t(`pathways.${code}.audience`)} />
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="font-bold text-brand">{t("eligibility")}</h2>
          <PlainText text={own(code, "eligibility") ?? t("eligibilityText")} />
        </Card>
        <Card className="flex flex-col gap-2">
          <h2 className="font-bold text-brand">{t("objectives")}</h2>
          <ul className="list-disc ps-5">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Card>
        {PENDING.map((k) => {
          const text = own(code, k);
          return (
            <Card key={k} className="flex flex-col gap-2">
              <h2 className="font-bold text-brand">{t(k)}</h2>
              {text ? <PlainText text={text} /> : <p className="text-muted">{t("tba")}</p>}
            </Card>
          );
        })}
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
