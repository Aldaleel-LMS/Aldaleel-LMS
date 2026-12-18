import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/auth-forms";
import { GoogleButton } from "@/components/auth/google-button";
import { Alert } from "@/components/ui/alert";
import { safeNextPath } from "@/lib/auth/paths";

export async function generateMetadata({ params }: PageProps<"/[locale]/auth/login">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("loginTitle"), robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[locale]/auth/login">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const t = await getTranslations("Auth");
  const rawNext = typeof sp.next === "string" ? sp.next : undefined;
  const next = rawNext ? safeNextPath(rawNext, locale as Locale) : undefined;

  return (
    <AuthCard title={t("loginTitle")} subtitle={t("loginSubtitle")}>
      {sp.error === "link" ? <Alert tone="error">{t("linkExpired")}</Alert> : null}
      <LoginForm next={next} />
      <GoogleButton next={next} />
      <div className="flex flex-col gap-2 text-sm">
        <Link href="/auth/forgot-password">{t("forgotLink")}</Link>
        <p className="text-muted">
          {t("noAccount")} <Link href="/auth/register">{t("submitRegister")}</Link>
        </p>
      </div>
    </AuthCard>
  );
}
