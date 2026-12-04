import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { adminLists } from "@/lib/admin/queries";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader } from "@/components/admin/ui";
import { ProgramForm } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";

export default async function NewProgramPage({ params }: PageProps<"/[locale]/admin/programs/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, lists] = await Promise.all([getTranslations("Admin"), adminLists()]);
  return (
    <>
      <AdminHeader title={t("newProgram")} />
      <Card>
        <ProgramForm
          categories={lists.categories.map((c) => ({
            value: c.id,
            label: pick(c, "name", locale as Locale) ?? "",
          }))}
          tracks={lists.tracks.map((c) => ({ value: c.code, label: c.code }))}
        />
      </Card>
    </>
  );
}
