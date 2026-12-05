import { getTranslations } from "@/lib/runtime/intl-server";
import { Card } from "@/components/ui/card";
import { PathwayInterestForm } from "@/components/content/request-forms";
import { ScrollToHash } from "@/components/content/scroll-to-hash";

export async function InterestSection({ pathway }: { pathway?: string }) {
  const t = await getTranslations("Site");
  return (
    <section id="register" aria-labelledby="register-title" className="flex scroll-mt-36 flex-col gap-4">
      <ScrollToHash id="register" />
      <h2 id="register-title" className="text-2xl font-bold text-brand">
        {t("formTitle")}
      </h2>
      <p className="max-w-3xl text-muted">{t("formBody")}</p>
      <Card className="max-w-3xl">
        <PathwayInterestForm pathway={pathway} />
      </Card>
    </section>
  );
}
