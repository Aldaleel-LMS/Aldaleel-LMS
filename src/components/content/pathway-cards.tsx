import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { CertificationBadge } from "@/components/content/certification-badge";
import { PATHWAYS } from "@/lib/site/content";

export async function PathwayCards() {
  const t = await getTranslations("Site");
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {PATHWAYS.map((code) => (
        <li key={code}>
          <Card className="flex h-full flex-col gap-3">
            <div className="flex items-center gap-3">
              <CertificationBadge code={code} size={56} />
              <div>
                <h3 className="font-latin text-xl font-semibold text-brand" dir="ltr">
                  {code}
                </h3>
                <p className="font-semibold">{t(`pathways.${code}.title`)}</p>
              </div>
            </div>
            <p>{t(`pathways.${code}.summary`)}</p>
            <p className="text-muted">
              <strong>{t("forWhom")}: </strong>
              {t(`pathways.${code}.audience`)}
            </p>
            <ul className="list-disc ps-5 text-muted">
              {(["i1", "i2", "i3"] as const).map((i) => (
                <li key={i}>{t(`pathways.${code}.outcomes.${i}`)}</li>
              ))}
            </ul>
            <p className="text-muted">
              <strong>{t("goal")}: </strong>
              {t(`pathways.${code}.goal`)}
            </p>
            <div className="mt-auto flex flex-wrap gap-3">
              <Link href={`/certifications/view?code=${code}`} className={buttonStyles.primary}>
                {t("details")}
              </Link>
              <Link href={`/certifications/view?code=${code}#register`} className={buttonStyles.secondary}>
                {t("notify")}
              </Link>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
