import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { AuthCard } from "@/components/auth/auth-card";
import { MfaLoginForm } from "@/components/auth/mfa-login-form";

export async function generateMetadata({ params }: PageProps<"/[locale]/auth/mfa">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("mfaTitle"), robots: { index: false } };
}

export default async function MfaPage({ params }: PageProps<"/[locale]/auth/mfa">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Auth");
  return (
    <AuthCard title={t("mfaTitle")} subtitle={t("mfaSubtitle")}>
      <MfaLoginForm />
    </AuthCard>
  );
}
