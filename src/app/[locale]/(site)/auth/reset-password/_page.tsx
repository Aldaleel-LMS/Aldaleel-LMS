import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { Alert } from "@/components/ui/alert";
import { getCurrentUser } from "@/lib/auth/dal";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/auth/reset-password">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("resetTitle"), robots: { index: false } };
}

export default async function ResetPasswordPage({ params }: PageProps<"/[locale]/auth/reset-password">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, user] = await Promise.all([getTranslations("Auth"), getCurrentUser()]);
  return (
    <AuthCard title={t("resetTitle")} subtitle={t("resetSubtitle")}>
      {user ? (
        <ResetPasswordForm />
      ) : (
        <>
          <Alert tone="info">{t("resetNeedsLink")}</Alert>
          <Link href="/auth/forgot-password" className="text-sm">
            {t("forgotTitle")}
          </Link>
        </>
      )}
    </AuthCard>
  );
}
