import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { getCertificate, sheetLink } from "@/lib/certificates/queries";
import { uuid } from "@/lib/validation/common";
import { TRIPOLI } from "@/lib/trainer/stats";
import { AdminHeader, StatusBadge } from "@/components/admin/ui";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { PrintButton } from "@/components/certificates/print-button";
import { RevokeForm } from "@/components/certificates/forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

export default async function Page({ params }: PageProps<"/[locale]/admin/certificates/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  const cert = await getCertificate(id);
  if (!cert) notFound();
  const [t, format, sheet] = await Promise.all([
    getTranslations("Certificates"),
    getFormatter(),
    sheetLink(locale, cert.verification_code),
  ]);

  return (
    <>
      <div className="flex flex-col gap-1">
        <Link href="/admin/certificates" className="text-sm">
          {t("adminTitle")}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <AdminHeader title={t("certificate")} />
          <StatusBadge status={cert.revoked_at ? "revoked" : "valid"} />
        </div>
      </div>
      {cert.revoked_at ? (
        <Alert tone="error">
          {t("revokedOn", {
            date: format.dateTime(new Date(cert.revoked_at), {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: TRIPOLI,
            }),
            reason: cert.revoke_reason ?? "",
          })}
        </Alert>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <PrintButton />
          <Link href={`/verify/result?code=${cert.verification_code}`} className="text-sm">
            {t("openVerify")}
          </Link>
        </div>
      )}
      <CertificateSheet cert={cert} qr={sheet.qr} link={sheet.link} />
      {cert.revoked_at ? null : (
        <Card className="flex flex-col gap-3">
          <h2 className="text-lg font-bold text-brand">{t("revoke")}</h2>
          <RevokeForm id={id} />
        </Card>
      )}
    </>
  );
}
