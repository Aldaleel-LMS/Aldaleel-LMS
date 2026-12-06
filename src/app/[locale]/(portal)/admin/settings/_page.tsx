import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { SETTING_KEYS } from "@/lib/admin/setting-keys";
import { AdminHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";
import { SettingsTabs } from "@/components/admin/settings-tabs";

export default async function AdminSettingsPage({ params }: PageProps<"/[locale]/admin/settings">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, supabase] = await Promise.all([getTranslations("Admin"), createClient()]);
  const { data } = await supabase
    .from("site_settings")
    .select("key, value_ar, value_en")
    .in("key", [...SETTING_KEYS]);
  const values = Object.fromEntries(
    (data ?? []).map((r) => [r.key, { value_ar: r.value_ar, value_en: r.value_en }]),
  );
  return (
    <>
      <AdminHeader title={t("settings")} />
      <SettingsTabs />
      <p className="text-sm text-muted">{t("settingsIntro")}</p>
      <Card>
        <SettingsForm values={values} />
      </Card>
    </>
  );
}
