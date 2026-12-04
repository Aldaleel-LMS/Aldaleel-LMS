import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { OrganizationForm } from "@/components/admin/org-forms";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default async function Page({ params }: PageProps<"/[locale]/admin/organizations">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const supabase = await createClient();
  const [t, { data: orgs }, { data: members }] = await Promise.all([
    getTranslations("Orgs"),
    supabase.from("organizations").select("*").order("name_en"),
    supabase.from("organization_members").select("organization_id, user_id, is_manager"),
  ]);
  const count = (id: string) => (members ?? []).filter((m) => m.organization_id === id);
  const rows = orgs ?? [];

  return (
    <>
      <AdminHeader title={t("adminTitle")} />
      <p className="text-sm text-muted">{t("adminIntro")}</p>
      {rows.length === 0 ? (
        <EmptyState>{t("none")}</EmptyState>
      ) : (
        <Table head={[t("fields.name"), t("fields.type"), t("employees"), t("managers"), t("fields.status")]}>
          {rows.map((o) => {
            const list = count(o.id);
            return (
              <tr key={o.id}>
                <td className="px-4 py-3">
                  <Link href={`/admin/organizations/edit?id=${o.id}`} className="font-semibold">
                    {pick(o, "name", l)}
                  </Link>
                </td>
                <td className="px-4 py-3">{t(`types.${o.type as "bank"}`)}</td>
                <td className="px-4 py-3 font-latin">{list.length}</td>
                <td className="px-4 py-3 font-latin">{list.filter((m) => m.is_manager).length}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={o.status} label={t(`status.${o.status as "active"}`)} />
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <Card className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-brand">{t("new")}</h2>
        <OrganizationForm />
      </Card>
    </>
  );
}
