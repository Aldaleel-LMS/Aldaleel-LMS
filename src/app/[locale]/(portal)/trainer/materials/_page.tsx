import type { PageProps } from "@/lib/runtime/types";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { getTranslations, setRequestLocale } from "@/lib/runtime/intl-server";
import { requireUser } from "@/lib/auth/dal";
import { pick } from "@/lib/i18n/pick";
import { materialsFor, myGroups } from "@/lib/trainer/queries";
import { MaterialForm, TrainerDeleteButton } from "@/components/trainer/forms";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/trainer/materials">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Trainer.nav" });
  return { title: t("materials") };
}

export default async function Page({ params }: PageProps<"/[locale]/trainer/materials">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const l = locale as Locale;
  const user = await requireUser(l, `/${locale}/trainer/materials`);
  const [t, groups] = await Promise.all([getTranslations("Trainer"), myGroups(user)]);
  const materials = await materialsFor(groups.map((g) => g.group_id));
  const label = new Map(groups.map((g) => [g.group_id, `${g.code} · ${pick(g, "course_title", l)}`]));
  const open = groups.filter((g) => g.status !== "completed");

  return (
    <>
      <h1 className="text-2xl font-bold text-brand">{t("nav.materials")}</h1>
      <p className="text-sm text-muted">{t("materials.intro")}</p>
      {groups.length === 0 ? (
        <EmptyState>{t("noGroups")}</EmptyState>
      ) : (
        <>
          {materials.length === 0 ? (
            <EmptyState>{t("materials.none")}</EmptyState>
          ) : (
            <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white text-sm">
              {materials.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="flex min-w-0 flex-col">
                    <a href={m.url} target="_blank" rel="noopener noreferrer" className="font-semibold">
                      {pick(m, "title", l)}
                    </a>
                    <span className="text-muted">
                      {label.get(m.group_id)}
                      {m.is_visible ? "" : ` · ${t("materials.hidden")}`}
                    </span>
                  </div>
                  <TrainerDeleteButton
                    table="group_materials"
                    id={m.id}
                    redirectTo={`/${locale}/trainer/materials`}
                  />
                </li>
              ))}
            </ul>
          )}
          {open.length > 0 ? (
            <Card className="flex flex-col gap-3">
              <h2 className="text-lg font-bold text-brand">{t("materials.add")}</h2>
              <MaterialForm
                groups={open.map((g) => ({ value: g.group_id, label: label.get(g.group_id) ?? g.code }))}
              />
            </Card>
          ) : null}
        </>
      )}
    </>
  );
}
