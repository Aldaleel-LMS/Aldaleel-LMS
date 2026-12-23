import { getLocale, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { getPublicSettings } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { PlainText } from "./plain-text";
import { PageContainer, PageHeader } from "./page-header";

/** A public page whose text the company stores in the site_settings table. */
export async function SettingsPage({
  settingKey,
  title,
  children,
}: {
  settingKey: string;
  title: string;
  children?: React.ReactNode;
}) {
  const [locale, settings, t] = await Promise.all([
    getLocale(),
    getPublicSettings(),
    getTranslations("Pages"),
  ]);
  const row = settings.get(settingKey);
  const text = row ? pick(row, "value", locale as Locale) : null;
  return (
    <PageContainer>
      <PageHeader title={title} />
      {text ? (
        <Card>
          <PlainText text={text} />
        </Card>
      ) : (
        <EmptyState>{t("pending")}</EmptyState>
      )}
      {children}
    </PageContainer>
  );
}
