import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const [t, meta, nav] = await Promise.all([
    getTranslations("Footer"),
    getTranslations("Meta"),
    getTranslations("Nav"),
  ]);
  const year = new Date().getFullYear();
  const columns = [
    {
      title: t("explore"),
      links: [
        { href: "/programs", label: nav("programs") },
        { href: "/certifications", label: nav("certifications") },
        { href: "/knowledge", label: nav("knowledge") },
        { href: "/news", label: nav("news") },
        { href: "/verify", label: t("verify") },
      ],
    },
    {
      title: t("company"),
      links: [
        { href: "/about", label: nav("about") },
        { href: "/corporate", label: nav("corporate") },
        { href: "/consulting", label: t("consulting") },
        { href: "/contact", label: nav("contact") },
      ],
    },
    {
      title: t("legal"),
      links: [
        { href: "/faq", label: t("faq") },
        { href: "/privacy", label: t("privacy") },
        { href: "/terms", label: t("terms") },
      ],
    },
  ];
  return (
    <footer className="mt-16 border-t border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 text-sm text-muted sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <p className="font-semibold leading-7 text-ink">{meta("companyName")}</p>
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title} className="flex flex-col gap-2">
              <span className="font-semibold text-ink">{col.title}</span>
              {col.links.map((l) => (
                <Link key={l.href} href={l.href} className="text-muted no-underline hover:text-brand">
                  {l.label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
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
