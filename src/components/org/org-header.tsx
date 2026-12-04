import { getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";

type Org = { id: string; name_ar: string; name_en: string };

/** Page title with the organization name, plus a switcher when the person manages several. */
export async function OrgHeader({
  title,
  org,
  list,
  locale,
}: {
  title: string;
  org: Org;
  list: Org[];
  locale: Locale;
}) {
  const t = await getTranslations("Org");
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <span className="text-sm text-muted">{pick(org, "name", locale)}</span>
        <h1 className="text-2xl font-bold text-brand">{title}</h1>
      </div>
      {list.length > 1 ? (
        <form method="get" className="flex items-end gap-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">{t("switch")}</span>
            <select
              name="org"
              defaultValue={org.id}
              className="min-h-11 rounded-lg border border-line bg-white px-3"
            >
              {list.map((o) => (
                <option key={o.id} value={o.id}>
                  {pick(o, "name", locale)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="min-h-11 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-brand"
          >
            {t("show")}
          </button>
        </form>
      ) : null}
    </div>
  );
}
