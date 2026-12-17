import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { quickActions, type PermissionSection } from "@/lib/permissions/sections";

type Scope = "admin" | "trainer" | "registrar";
const lines = (text: string) => text.split("\n").filter((l) => l.trim() && l.trim() !== "—");

/** The role's main actions as one row of buttons, at the top of its portal overview. */
export async function QuickActions({
  sections,
  detailsHref,
  detailsLabel,
}: {
  sections: PermissionSection[];
  detailsHref: string;
  detailsLabel: "seeAll" | "seeAllAdmin";
}) {
  const t = await getTranslations("Permissions");
  return (
    <section
      aria-labelledby="quick-actions"
      className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="quick-actions" className="text-lg font-bold text-brand">
          {t("quickTitle")}
        </h2>
        <Link href={detailsHref} className="text-sm">
          {t(detailsLabel)}
        </Link>
      </div>
      <p className="text-sm text-muted">{t("quickIntro")}</p>
      <ul className="flex flex-wrap gap-2">
        {quickActions(sections).map((a) => (
          <li key={a.href + a.key}>
            <Link href={a.href} className={`${buttonStyles.secondary} no-underline`}>
              {t(`actions.${a.key}`)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One card per portal section: what the role can do there, its limits, and a button per action. */
export async function SectionCards({ sections, scope }: { sections: PermissionSection[]; scope: Scope }) {
  const t = await getTranslations("Permissions");
  const limitKey = scope === "admin" ? "limits" : "cannot";
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {sections.map((s) => {
        const can = lines(t(`${scope}.${s.key}.can`));
        const limits = lines(t(`${scope}.${s.key}.${limitKey}`));
        return (
          <li
            key={s.key}
            id={`section-${s.key}`}
            className="flex scroll-mt-24 flex-col gap-3 rounded-xl border border-line bg-white p-4"
          >
            <h3 className="text-base font-bold text-brand">{t(`${scope}.${s.key}.name`)}</h3>
            <div>
              <p className="text-sm font-semibold text-teal">{t("canDo")}</p>
              <ul className="mt-1 flex list-disc flex-col gap-1 ps-5 text-sm">
                {can.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            {limits.length > 0 ? (
              <div>
                <p className="text-sm font-semibold text-muted">
                  {scope === "admin" ? t("limits") : t("cannotDo")}
                </p>
                <ul className="mt-1 flex list-disc flex-col gap-1 ps-5 text-sm text-muted">
                  {limits.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="mt-auto flex flex-wrap gap-2 pt-1">
              {s.actions.map((a) => (
                <Link
                  key={a.key}
                  href={a.href}
                  className={`${a.primary ? buttonStyles.primary : buttonStyles.secondary} no-underline`}
                >
                  {t(`actions.${a.key}`)}
                </Link>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A drop-down at the top of a portal overview: its usual content, or the permissions panel alone,
 * so the two never show stacked on one page.
 */
export async function OverviewSwitch({
  showPermissions,
  mainLabel,
}: {
  showPermissions: boolean;
  mainLabel: "viewMainAdmin" | "viewMainTrainer";
}) {
  const t = await getTranslations("Permissions");
  const base = "/admin";
  const tabs = [
    { href: base, label: t(mainLabel), on: !showPermissions },
    { href: `${base}?view=permissions`, label: t("viewPermissions"), on: showPermissions },
  ];
  const current = tabs.find((tab) => tab.on) ?? tabs[0];
  return (
    <nav aria-label={t("viewSwitch")} className="w-fit">
      {/* Keyed by the current view so the menu closes after switching. */}
      <details key={current.href} className="relative">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-brand">
          {current.label}
          <span aria-hidden="true">▾</span>
        </summary>
        <ul className="absolute start-0 top-full z-20 mt-1 flex min-w-full flex-col gap-1 rounded-xl border border-line bg-white p-1 shadow-lg">
          {tabs.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={tab.on ? "page" : undefined}
                className={`block whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold no-underline ${
                  tab.on ? "bg-brand text-white hover:text-white" : "text-brand hover:bg-brand-light"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
