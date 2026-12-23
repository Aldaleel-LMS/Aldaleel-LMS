import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import { buttonStyles } from "@/components/ui/button";
import { REGISTRAR_QUICK_ACTIONS } from "@/lib/registrar/quick-actions";

export async function QuickActions() {
  const t = await getTranslations("Registrar.quick");
  return (
    <section
      aria-labelledby="quick-actions"
      className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4"
    >
      <h2 id="quick-actions" className="text-lg font-bold text-brand">
        {t("title")}
      </h2>
      <p className="text-sm text-muted">{t("intro")}</p>
      <ul className="flex flex-wrap gap-2">
        {REGISTRAR_QUICK_ACTIONS.map((a) => (
          <li key={a.key}>
            <Link href={a.href} className={`${buttonStyles.secondary} no-underline`}>
              {t(a.key)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
