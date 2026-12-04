import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/auth/auth-card";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/auth/check-email">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("checkEmailTitle"), robots: { index: false } };
}

export default async function CheckEmailPage({ params }: PageProps<"/[locale]/auth/check-email">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Auth");
  return (
    <AuthCard title={t("checkEmailTitle")}>
      <p>{t("checkEmailBody")}</p>
      <Link href="/auth/login" className="text-sm">
        {t("backToLogin")}
      </Link>
    </AuthCard>
  );
}
