import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/admin/settings-form";
import { SubTabs } from "@/components/admin/sub-tabs";
import { SETTING_TABS, type SettingTab } from "@/lib/admin/setting-keys";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/settings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Settings" });
  return { title: t("title") };
}

/** What the company controls itself: the look, exams, maintenance, and the public pages' text. */
export default async function SettingsPage({ params, searchParams }: PageProps<"/[locale]/admin/settings">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, supabase] = await Promise.all([getTranslations("Settings"), createClient()]);
  const sp = await searchParams;
  const tabs = Object.keys(SETTING_TABS) as SettingTab[];
  const tab = tabs.find((x) => x === sp.tab) ?? "look";
  const { data } = await supabase.from("site_settings").select("key, value_ar, value_en");
  const values = Object.fromEntries((data ?? []).map((r) => [r.key, { ar: r.value_ar ?? "", en: r.value_en ?? "" }]));
  return (
    <>
      <h1 className="text-xl font-bold text-brand">{t("title")}</h1>
      <SubTabs
        label={t("title")}
        tabs={tabs.map((x) => ({
          href: x === "look" ? "/admin/settings" : `/admin/settings?tab=${x}`,
          text: t(`tab.${x}`),
          active: x === tab,
        }))}
      />
      {tab === "contact" || tab === "pages" || tab === "maintenance" ? <p className="text-sm text-muted">{t("intro")}</p> : null}
      {SETTING_TABS[tab].map((group) => (
        <SettingsForm key={group} group={group} values={values} />
      ))}
    </>
  );
}
