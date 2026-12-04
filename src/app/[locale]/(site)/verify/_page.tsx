import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { isCodeShape, normalizeCode } from "@/lib/certificates/code";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { VerifyForm } from "@/components/certificates/verify-form";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

export async function generateMetadata({ params }: PageProps<"/[locale]/verify">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Verify" });
  return { title: t("title"), description: t("intro") };
}

export default async function Page({ params, searchParams }: PageProps<"/[locale]/verify">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const raw = typeof sp.code === "string" ? sp.code.slice(0, 64) : "";
  if (raw && isCodeShape(raw)) redirect(`/${locale}/verify/result/?code=${normalizeCode(raw)}`);
  const t = await getTranslations("Verify");
  return (
    <PageContainer>
      <PageHeader title={t("title")} intro={t("intro")} />
      <Card className="flex max-w-xl flex-col gap-4">
        {raw ? <Alert tone="error">{t("badShape")}</Alert> : null}
        <VerifyForm defaultValue={raw} />
      </Card>
      <p className="max-w-3xl text-sm text-muted">{t("privacy")}</p>
    </PageContainer>
  );
}
