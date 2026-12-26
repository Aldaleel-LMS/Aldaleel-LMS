import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { CompanyStatistics } from "@/components/admin/company-statistics";
import { loadStatistics } from "@/lib/statistics/load";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/statistics">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Statistics" });
  return { title: t("companyTitle") };
}

export default async function CompanyStatisticsPage({ params }: PageProps<"/[locale]/admin/statistics">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const supabase = await createClient();
  const [data, users, certificates] = await Promise.all([
    loadStatistics(locale as Locale),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("issued_certificates").select("id, cert_no, trainer_id, issued_at, revoked_at, replaces_id").limit(1000),
  ]);
  const replaced = new Set((certificates.data ?? []).map((c) => c.replaces_id));
  return (
    <CompanyStatistics
      {...data}
      users={users.count ?? 0}
      certificates={(certificates.data ?? []).map((c) => ({
        trainerId: c.trainer_id ?? "",
        program: c.cert_no?.split("-")[1] ?? "",
        date: c.issued_at.slice(0, 10),
        status: replaced.has(c.id) ? "replaced" : c.revoked_at ? "revoked" : "issued",
      }))}
    />
  );
}
