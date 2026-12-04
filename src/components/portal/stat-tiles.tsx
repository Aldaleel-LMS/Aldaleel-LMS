import { getTranslations } from "@/lib/runtime/intl-server";

type StatKey = "activeCourses" | "completedCourses" | "upcomingSessions" | "certificates";

/** Shows "—" until real records exist; values are never estimated. */
export async function StatTiles({ items }: { items: { key: StatKey; value: number | null }[] }) {
  const t = await getTranslations("Portal");
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map((s) => (
          <div key={s.key} className="rounded-xl border border-line bg-white p-4">
            <span className="text-sm text-muted">{t(`stat.${s.key}`)}</span>
            <div className="font-latin text-2xl font-semibold text-brand">{s.value ?? "—"}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">{t("statsNote")}</p>
    </div>
  );
}
