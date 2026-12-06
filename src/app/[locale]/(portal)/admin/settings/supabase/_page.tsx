import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { AdminHeader } from "@/components/admin/ui";
import { SettingsTabs } from "@/components/admin/settings-tabs";
import { SupabaseControlCenter } from "@/components/admin/supabase/control-center";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/settings/supabase">) {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "SupabaseCC" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AdminSupabasePage({ params }: PageProps<"/[locale]/admin/settings/supabase">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("SupabaseCC");
  return (
    <>
      <AdminHeader title={t("title")} />
      <SettingsTabs />
      <p className="text-sm text-muted">{t("intro")}</p>
      <SupabaseControlCenter />
    </>
  );
}
