import type { PageProps } from "@/lib/runtime/types";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/dal";
import { getCertificate, sheetLink } from "@/lib/certificates/queries";
import { uuid } from "@/lib/validation/common";
import { CertificateSheet } from "@/components/certificates/certificate-sheet";
import { PrintButton } from "@/components/certificates/print-button";
import { Alert } from "@/components/ui/alert";

export default async function Page({ params }: PageProps<"/[locale]/learn/certificates/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!uuid.safeParse(id).success) notFound();
  await requireUser(locale as Locale, `/${locale}/learn/certificates/view?id=${id}`);
  const cert = await getCertificate(id);
  if (!cert) notFound();
  const [t, sheet] = await Promise.all([
    getTranslations("Certificates"),
    sheetLink(locale, cert.verification_code),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/learn/certificates" className="text-sm">
          {t("mine")}
        </Link>
        {cert.revoked_at ? null : <PrintButton />}
      </div>
      {cert.revoked_at ? (
        <Alert tone="error">{t("revokedNote")}</Alert>
      ) : (
        <p className="text-sm text-muted">{t("printHint")}</p>
      )}
      <CertificateSheet cert={cert} qr={sheet.qr} link={sheet.link} />
    </>
  );
}
