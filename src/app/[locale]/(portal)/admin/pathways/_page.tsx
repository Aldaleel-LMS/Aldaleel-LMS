import type { PageProps } from "@/lib/runtime/types";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader } from "@/components/admin/ui";
import { PathwayForm } from "@/components/admin/pathway-form";
import { Card } from "@/components/ui/card";
import { PATHWAYS } from "@/lib/site/content";
import { PATHWAY_FIELDS, pathwayKey } from "@/lib/site/pathway-fields";

export default async function AdminPathwaysPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/pathways">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const sp = await searchParams;
  const code = PATHWAYS.find((c) => c === sp.code) ?? "PMP";
  const [t, supabase] = await Promise.all([getTranslations("Admin"), createClient()]);
  const { data } = await supabase
    .from("site_settings")
    .select("key, value_ar, value_en")
    .in(
      "key",
      PATHWAY_FIELDS.map((f) => pathwayKey(code, f)),
    );
  const values = Object.fromEntries(
    (data ?? []).map((r) => [r.key, { value_ar: r.value_ar, value_en: r.value_en }]),
  );
  return (
    <>
      <AdminHeader title={t("pathways")} />
      <p className="text-sm text-muted">{t("pathwaysIntro")}</p>
      <nav aria-label={t("pathways")} className="flex flex-wrap gap-2">
        {PATHWAYS.map((c) => (
          <Link
            key={c}
            href={`/admin/pathways?code=${c}`}
            aria-current={c === code ? "page" : undefined}
            className={`rounded-full border px-4 py-1.5 text-sm no-underline ${c === code ? "border-brand bg-brand text-white" : "border-line bg-white text-ink"}`}
          >
            {c}
          </Link>
        ))}
      </nav>
      <Card>
        {/* The key resets the fields when another pathway is picked. */}
        <PathwayForm key={code} code={code} values={values} />
      </Card>
    </>
  );
}
