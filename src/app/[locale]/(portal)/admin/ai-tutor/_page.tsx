import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { TUTOR_MODEL, tutorConfigured } from "@/lib/tutor/config";
import { AdminHeader, StatusBadge, Table } from "@/components/admin/ui";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";

export default async function Page({ params }: PageProps<"/[locale]/admin/ai-tutor">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const supabase = await createClient();
  const [t, format, { data }] = await Promise.all([
    getTranslations("Tutor"),
    getFormatter(),
    supabase.rpc("admin_ai_usage", { p_days: 30 }),
  ]);
  const on = tutorConfigured();
  const rows = data ?? [];

  return (
    <>
      <AdminHeader title={t("adminTitle")} />
      <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted">{t("status")}:</span>
          <StatusBadge status={on ? "active" : "pending"} label={on ? t("enabled") : t("notEnabled")} />
        </div>
        <div>
          <span className="text-muted">{t("model")}: </span>
          <span dir="ltr" className="font-latin">
            {TUTOR_MODEL}
          </span>
        </div>
        <div className="text-muted">{t("limitNote")}</div>
      </div>
      {!on ? <Alert tone="info">{t("setupHint")}</Alert> : null}
      <p className="text-sm text-muted">{t("privacyNote")}</p>
      <h2 className="text-lg font-bold text-brand">{t("usageTitle")}</h2>
      {rows.length === 0 ? (
        <EmptyState>{t("noUsage")}</EmptyState>
      ) : (
        <Table head={[t("date"), t("users"), t("messages"), t("tokensIn"), t("tokensOut")]}>
          {rows.map((r) => (
            <tr key={r.usage_date}>
              <td className="px-4 py-3 whitespace-nowrap">
                {format.dateTime(new Date(`${r.usage_date}T12:00:00Z`), {
                  dateStyle: "medium",
                  timeZone: "UTC",
                })}
              </td>
              <td className="px-4 py-3 font-latin">{r.users}</td>
              <td className="px-4 py-3 font-latin">{r.messages}</td>
              <td className="px-4 py-3 font-latin">{format.number(r.tokens_in)}</td>
              <td className="px-4 py-3 font-latin">{format.number(r.tokens_out)}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
