import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { CertificateView } from "@/components/certificates/certificate-view";
import { EmptyState } from "@/components/ui/empty-state";
import { mergeDesign } from "@/lib/certificates/design";

export async function generateMetadata({ params }: PageProps<"/[locale]/learn/certificate">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Certificates" });
  return { title: t("title") };
}

export default async function CertificatePage({ params, searchParams }: PageProps<"/[locale]/learn/certificate">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : "";
  const [t, supabase] = await Promise.all([getTranslations("Certificates"), createClient()]);
  // The database shows a trainee their own certificates, and a trainer those sent to them.
  const { data: c } = await supabase
    .from("issued_certificates")
    .select(
      "cert_no, type, verification_code, holder_name_en, holder_name_ar, course_title_en, duration_hours, issued_at, revoked_at, trainer_name, enrollments(course_groups(courses(id, code)))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!c || c.revoked_at) return <EmptyState>{t("noRecords")}</EmptyState>;
  let course = c.enrollments?.course_groups?.courses;
  if (!course) {
    // A trainer opening a certificate sent to them does not read the registration itself.
    const sent = (await supabase.rpc("sent_certificate_course", { p_certificate_id: id })).data?.[0];
    if (sent) course = { id: sent.course_id, code: sent.course_code };
  }
  const { data: settings } = await supabase
    .from("certificate_designs")
    .select("design, show_verification")
    .eq("course_id", course?.id ?? "")
    .maybeSingle();
  const base = typeof window === "undefined" ? "" : `${window.location.host}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}`;
  return (
    <CertificateView
      design={mergeDesign(course?.code ?? "", settings?.design)}
      data={{
        holder: c.holder_name_en ?? c.holder_name_ar ?? "",
        hours: c.duration_hours,
        courseTitle: c.course_title_en,
        issuedAt: c.issued_at,
        number: c.cert_no ?? "",
        trainer: c.trainer_name ?? "",
        attendance: c.type === "attendance",
        verify: settings?.show_verification === false ? "" : `Verify: ${base}/en/verify/?code=${c.verification_code}`,
      }}
    />
  );
}
