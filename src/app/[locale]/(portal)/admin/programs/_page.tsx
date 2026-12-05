import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";
import { CertificationBadge } from "@/components/content/certification-badge";

export default async function AdminProgramsPage({ params }: PageProps<"/[locale]/admin/programs">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, format, supabase] = await Promise.all([getTranslations("Admin"), getFormatter(), createClient()]);
  const { data } = await supabase
    .from("programs")
    .select("id, slug, title_ar, title_en, status, certification_code, updated_at")
    .order("sort_order")
    .order("updated_at", { ascending: false });
  const rows = data ?? [];
  return (
    <>
      <AdminHeader title={t("programs")} action={{ href: "/admin/programs/new", label: t("newProgram") }} />
      {rows.length === 0 ? (
        <EmptyState>{t("list.empty")}</EmptyState>
      ) : (
        <Table head={[t("list.title"), t("fields.track"), t("list.status"), t("list.updated")]}>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/programs/view?slug=${p.id}`}>{pick(p, "title", locale as Locale)}</Link>
              </td>
              <td className="px-4 py-3 font-latin" dir="ltr">
                <span className="flex items-center gap-2">
                  <CertificationBadge code={p.certification_code} size={32} />
                  {p.certification_code ?? "—"}
                </span>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={p.status} />
              </td>
              <td className="px-4 py-3 text-muted">
                {format.dateTime(new Date(p.updated_at), { dateStyle: "medium" })}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
