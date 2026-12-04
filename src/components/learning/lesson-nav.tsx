import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";
import type { OutlineModule } from "@/lib/learning/outline";

/**
 * The course's modules and lessons. `hrefFor` returns null for a lesson the
 * reader can't open, which is then shown locked.
 */
export async function LessonNav({
  modules,
  currentId,
  completed,
  hrefFor,
}: {
  modules: OutlineModule[];
  currentId?: string;
  completed: Set<string>;
  hrefFor: (lessonId: string, free: boolean) => string | null;
}) {
  const t = await getTranslations("Learning");
  return (
    <nav aria-label={t("contents")} className="flex flex-col gap-4">
      {modules.map((m, i) => (
        <div key={m.id} className="flex flex-col gap-1.5">
          <h3 className="text-sm font-semibold text-brand">
            <span className="font-latin text-muted">{i + 1}.</span> {m.title}
          </h3>
          {m.lessons.length === 0 ? null : (
            <ul className="flex flex-col overflow-hidden rounded-lg border border-line text-sm">
              {m.lessons.map((ls) => {
                const href = hrefFor(ls.id, ls.free);
                const done = completed.has(ls.id);
                const current = ls.id === currentId;
                const mark = done ? (
                  <span aria-label={t("completed")} className="text-teal">
                    ✓
                  </span>
                ) : href ? (
                  <span aria-hidden className="inline-block size-3 rounded-full border border-[#B7C3D3]" />
                ) : (
                  <span aria-label={t("lockedShort")}>🔒</span>
                );
                const row = (
                  <>
                    <span className="w-4 shrink-0 text-center">{mark}</span>
                    <span className="flex-1">{ls.title}</span>
                    {ls.free ? (
                      <span className="rounded-full bg-teal-light px-2 py-0.5 text-xs text-[#0B6466]">
                        {t("previewBadge")}
                      </span>
                    ) : null}
                  </>
                );
                return (
                  <li key={ls.id} className="border-b border-line last:border-b-0">
                    {href ? (
                      <Link
                        href={href}
                        aria-current={current ? "page" : undefined}
                        className={`flex items-center gap-2 px-3 py-2 no-underline ${
                          current
                            ? "bg-brand-light font-semibold text-brand-deep"
                            : "text-ink hover:bg-[#F7F8FC]"
                        }`}
                      >
                        {row}
                      </Link>
                    ) : (
                      <span className="flex items-center gap-2 px-3 py-2 text-muted">{row}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ))}
    </nav>
  );
}
