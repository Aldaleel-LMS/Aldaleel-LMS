import { getLocale, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { getPublicSettings } from "@/lib/catalog/queries";
import { pick } from "@/lib/i18n/pick";
import { parseFaq } from "@/lib/site/content";

const DEFAULTS = ["i1", "i2", "i3", "i4", "i5", "i6", "i7", "i8"] as const;

/** Questions written by staff (page.faq) replace the built-in ones. */
export async function FaqList() {
  const [locale, settings, t] = await Promise.all([
    getLocale(),
    getPublicSettings(),
    getTranslations("Site"),
  ]);
  const row = settings.get("page.faq");
  const custom = parseFaq((row ? pick(row, "value", locale as Locale) : null) ?? "");
  const items = custom.length ? custom : DEFAULTS.map((i) => ({ q: t(`faq.${i}.q`), a: t(`faq.${i}.a`) }));
  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => (
        <details key={item.q} className="rounded-xl border border-line bg-white px-5 py-3">
          <summary className="min-h-8 cursor-pointer font-semibold">{item.q}</summary>
          <p className="whitespace-pre-line pt-2 text-muted">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
