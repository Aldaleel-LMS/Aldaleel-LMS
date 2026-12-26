import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { setRequestLocale } from "@/lib/runtime/intl-server";
import { EditUserSection } from "@/components/admin/edit-user-section";

export default async function EditUserPage({ params, searchParams }: PageProps<"/[locale]/registration/users/edit">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <EditUserSection locale={locale as Locale} sp={await searchParams} base="/registration" />;
}
