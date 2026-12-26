import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getFormatter, getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { createClient } from "@/lib/supabase/server";
import { formatCode, isCodeShape } from "@/lib/certificates/code";
import { pick } from "@/lib/i18n/pick";
import { TRIPOLI } from "@/lib/time";
import { PageContainer, PageHeader } from "@/components/content/page-header";
import { VerifyForm } from "@/components/certificates/verify-form";
import { Card } from "@/components/ui/card";
import { CourseName } from "@/components/content/course-logo";

export async function generateMetadata({ params }: PageProps<"/[locale]/verify/[code]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Verify" });
  // Results name a person: keep them out of search engines.
  return { title: t("resultTitle"), robots: { index: false, follow: false } };
}

export default async function Page({ params }: PageProps<"/[locale]/verify/[code]">) {
  const { locale, code } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const [t, format] = await Promise.all([getTranslations("Verify"), getFormatter()]);
  let cert = null;
  if (isCodeShape(code)) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("verify_certificate", { p_code: code });
    cert = data?.[0] ?? null;
  }
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "long", timeZone: TRIPOLI });

  return (
    <PageContainer>
      <PageHeader
        title={t("resultTitle")}
        eyebrow={<span className="font-latin">{formatCode(code.slice(0, 64))}</span>}
      />
      {!cert ? (
        <Card
          className="flex max-w-2xl flex-col gap-3 border-danger/40"
          data-testid="verify-result"
          data-status="not_found"
        >
          <h2 className="text-xl font-bold text-danger">{t("notFound")}</h2>
          <p className="text-muted">{t("notFoundBody")}</p>
        </Card>
      ) : (
        <Card
          className={`flex max-w-2xl flex-col gap-4 ${cert.revoked_at ? "border-danger/40" : "border-teal/40"}`}
          data-testid="verify-result"
          data-status={cert.revoked_at ? "revoked" : "valid"}
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className={`flex size-10 items-center justify-center rounded-full text-xl font-bold text-white ${cert.revoked_at ? "bg-danger" : "bg-teal"}`}
            >
              {cert.revoked_at ? "✗" : "✓"}
            </span>
            <h2 className={`text-xl font-bold ${cert.revoked_at ? "text-danger" : "text-[#0B6466]"}`}>
              {cert.revoked_at ? t("revoked", { date: when(cert.revoked_at) }) : t("valid")}
            </h2>
          </div>
          {cert.replaced_by ? (
            <p className="text-sm font-semibold">
              {t("replacedBy")}: <bdi dir="ltr">{cert.replaced_by}</bdi>
            </p>
          ) : null}
          <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted">{t("serial")}</dt>
            <dd className="font-semibold"><bdi dir="ltr">{cert.cert_no}</bdi></dd>
            <dt className="text-muted">{t("holder")}</dt>
            <dd className="font-semibold">{pick(cert, "holder_name", l)}</dd>
            <dt className="text-muted">{t("course")}</dt>
            <dd className="font-semibold">
              <CourseName title={pick(cert, "course_title", l)} size="sm" />
            </dd>
            <dt className="text-muted">{t("type")}</dt>
            <dd>{t(`types.${cert.type === "attendance" ? "attendance" : "completion"}`)}</dd>
            <dt className="text-muted">{t("issued")}</dt>
            <dd>{when(cert.issued_at)}</dd>
          </dl>
          <p className="text-xs text-muted">{t("issuer")}</p>
        </Card>
      )}
      <Card className="flex max-w-2xl flex-col gap-3">
        <h2 className="font-semibold text-brand">{t("another")}</h2>
        <VerifyForm />
      </Card>
    </PageContainer>
  );
}
