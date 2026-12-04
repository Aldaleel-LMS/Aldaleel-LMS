import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader } from "@/components/admin/ui";
import { CategoryForm, DeleteButton } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";

export default async function AdminCategoriesPage({ params }: PageProps<"/[locale]/admin/categories">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, f, supabase] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Forms"),
    createClient(),
  ]);
  const { data } = await supabase.from("program_categories").select("*").order("sort_order").order("name_en");
  return (
    <>
      <AdminHeader title={t("categories")} />
      {(data ?? []).map((c) => (
        <Card key={c.id} className="flex flex-col gap-2">
          <CategoryForm category={c} />
          <DeleteButton table="program_categories" id={c.id} redirectTo={`/${locale}/admin/categories`} />
        </Card>
      ))}
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{f("add")}</h2>
        <CategoryForm />
      </Card>
    </>
  );
}
