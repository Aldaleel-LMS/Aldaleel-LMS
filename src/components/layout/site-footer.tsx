import { getTranslations } from "next-intl/server";

export async function SiteFooter() {
  const [t, meta] = await Promise.all([getTranslations("Footer"), getTranslations("Meta")]);
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 border-t border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:px-6">
        <p className="font-semibold text-ink">{meta("companyName")}</p>
        <p className="max-w-3xl leading-7" data-testid="pmi-disclaimer">
          {t.rich("disclaimer", { en: (chunks) => <bdi dir="ltr">{chunks}</bdi> })}
        </p>
        <p>
          © {year} {meta("siteName")}. {t("rights")}
        </p>
      </div>
    </footer>
  );
}
