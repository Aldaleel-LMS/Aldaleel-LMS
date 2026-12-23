import { getFormatter, getLocale, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { pick } from "@/lib/i18n/pick";
import type { getOpenGroups } from "@/lib/catalog/queries";
import { Card } from "@/components/ui/card";

type Groups = Awaited<ReturnType<typeof getOpenGroups>>;

export async function CourseGroups({
  groups,
  modeById,
}: {
  groups: Groups;
  modeById: Map<string, string>;
}) {
  const [t, c, l, format] = await Promise.all([
    getTranslations("Groups"),
    getTranslations("Catalog"),
    getLocale(),
    getFormatter(),
  ]);
  const day = (d: string) => format.dateTime(new Date(d), { dateStyle: "medium" });
  return (
    <Card className="flex flex-col gap-3" id="groups">
      <h2 className="text-lg font-bold text-brand">{t("title")}</h2>
      {groups.length === 0 ? (
        <p className="text-sm text-muted">{t("none")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((g) => {
            const mode = g.delivery_option_id ? modeById.get(g.delivery_option_id) : null;
            return (
              <li key={g.id} className="flex flex-col gap-2 rounded-lg border border-line p-3 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <bdi dir="ltr" className="font-latin font-semibold text-brand">
                    {g.code}
                  </bdi>
                  <span className={g.seatsLeft === 0 ? "text-danger" : "text-[#0E5C32]"}>
                    {t("seatsLeft", { count: g.seatsLeft })}
                  </span>
                </div>
                <span>
                  {g.starts_on && g.ends_on
                    ? t("dates", { start: day(g.starts_on), end: day(g.ends_on) })
                    : g.starts_on
                      ? t("starts", { date: day(g.starts_on) })
                      : t("datesTbd")}
                </span>
                <span className="text-muted">
                  {[
                    mode ? c(`modes.${mode}` as "modes.in_person") : null,
                    pick(g, "location", l as Locale),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
