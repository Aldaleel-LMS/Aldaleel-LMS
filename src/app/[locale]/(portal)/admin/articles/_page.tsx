import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { pick } from "@/lib/i18n/pick";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/empty-state";

export default async function AdminArticlesPage({ params }: PageProps<"/[locale]/admin/articles">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, format, supabase] = await Promise.all([getTranslations("Admin"), getFormatter(), createClient()]);
  const { data } = await supabase
    .from("articles")
    .select("id, title_ar, title_en, type, status, updated_at")
    .order("updated_at", { ascending: false });
  const rows = data ?? [];
  return (
    <>
      <AdminHeader title={t("articles")} action={{ href: "/admin/articles/new", label: t("newArticle") }} />
      {rows.length === 0 ? (
        <EmptyState>{t("list.empty")}</EmptyState>
      ) : (
        <Table head={[t("list.title"), t("list.type"), t("list.status"), t("list.updated")]}>
          {rows.map((a) => (
            <tr key={a.id}>
              <td className="px-4 py-3">
                <Link href={`/admin/articles/edit?id=${a.id}`}>{pick(a, "title", locale as Locale)}</Link>
              </td>
              <td className="px-4 py-3">{t(`articleTypes.${a.type as "news"}`)}</td>
              <td className="px-4 py-3">
                <StatusBadge status={a.status} />
              </td>
              <td className="px-4 py-3 text-muted">
                {format.dateTime(new Date(a.updated_at), { dateStyle: "medium" })}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
