import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader } from "@/components/admin/ui";
import { CertificationForm } from "@/components/admin/forms";
import { Card } from "@/components/ui/card";
import { CertificationBadge } from "@/components/content/certification-badge";

export default async function AdminCertificationsPage({
  params,
}: PageProps<"/[locale]/admin/certifications">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, supabase] = await Promise.all([getTranslations("Admin"), createClient()]);
  const { data } = await supabase.from("professional_certifications").select("*").order("sort_order");
  return (
    <>
      <AdminHeader title={t("certifications")} />
      {(data ?? []).map((cert) => (
        <Card key={cert.code} className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <CertificationBadge code={cert.code} size={48} />
            <h2 className="font-latin text-lg font-bold text-brand" dir="ltr">
              {cert.code}
            </h2>
          </div>
          <CertificationForm cert={cert} />
        </Card>
      ))}
    </>
  );
}
