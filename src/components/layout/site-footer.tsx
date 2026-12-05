import { getLocale, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { getPublicSettings } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { AtpSeal } from "@/components/content/atp-section";
import { safeHttpsUrl, SOCIAL_ACCOUNTS } from "@/lib/site/content";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const [t, meta, nav] = await Promise.all([
    getTranslations("Footer"),
    getTranslations("Meta"),
    getTranslations("Nav"),
  ]);
  const year = new Date().getFullYear();
  const [locale, settings] = await Promise.all([getLocale(), getPublicSettings()]);
  const value = (key: string) => {
    const row = settings.get(key);
    return row ? pick(row, "value", locale as Locale) : null;
  };
  const email = value("contact.email");
  const phone = value("contact.phone");
  const whatsapp = value("contact.whatsapp")?.replace(/\D/g, "");
  const address = value("contact.address");
  const social = SOCIAL_ACCOUNTS.map(([key, label]) => ({ label, href: safeHttpsUrl(value(key)) })).filter(
    (s) => s.href,
  );
  const columns = [
    {
      title: t("explore"),
      links: [
        { href: "/programs", label: nav("programs") },
        { href: "/certifications", label: nav("certifications") },
        { href: "/knowledge", label: nav("knowledge") },
        { href: "/news", label: nav("news") },
        { href: "/verify", label: t("verify") },
        { href: "/auth/login", label: nav("login") },
      ],
    },
    {
      title: t("company"),
      links: [
        { href: "/about", label: nav("about") },
        { href: "/atp", label: nav("atp") },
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
        { href: "/refund", label: t("refund") },
      ],
    },
  ];
  return (
    <footer className="mt-16 border-t border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 text-[0.9375rem] text-muted sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col items-start gap-3">
            <p className="font-semibold leading-7 text-ink">{meta("companyName")}</p>
            <p className="leading-7">{meta("description")}</p>
            {email ? (
              <a href={`mailto:${email}`} dir="ltr">
                {email}
              </a>
            ) : null}
            {phone ? (
              <a href={`tel:${phone.replace(/\s/g, "")}`} dir="ltr">
                {phone}
              </a>
            ) : null}
            {whatsapp ? <a href={`https://wa.me/${whatsapp}`}>WhatsApp</a> : null}
            {address ? <p className="whitespace-pre-line">{address}</p> : null}
            {social.map((s) => (
              <a key={s.label} href={s.href!} rel="noopener noreferrer" target="_blank">
                {s.label}
              </a>
            ))}
            <AtpSeal size={88} />
          </div>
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
