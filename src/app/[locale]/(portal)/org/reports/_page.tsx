import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { currentOrganization } from "@/lib/org/queries";
import { OrgHeader } from "@/components/org/org-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ExportCsvButton } from "@/components/org/export-button";

export async function generateMetadata({ params }: PageProps<"/[locale]/org/reports">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Org" });
  return { title: t("reportsTitle") };
}

export default async function Page({ params, searchParams }: PageProps<"/[locale]/org/reports">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const [t, p, { list, current }] = await Promise.all([
    getTranslations("Org"),
    getTranslations("Portal"),
    currentOrganization(sp.org),
  ]);
  if (!current) return <EmptyState>{p("orgEmpty")}</EmptyState>;

  return (
    <>
      <OrgHeader title={t("reportsTitle")} org={current} list={list} locale={locale as Locale} />
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-5">
        <h2 className="text-lg font-bold text-brand">{t("exportTitle")}</h2>
        <p className="text-sm">{t("exportIntro")}</p>
        <p className="text-sm text-muted">{t("exportPrivacy")}</p>
        <div>
          <ExportCsvButton orgId={current.id} />
        </div>
      </div>
    </>
  );
}
