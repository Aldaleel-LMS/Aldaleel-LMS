import { getFormatter, getTranslations } from "@/lib/runtime/intl-server";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/i18n/pick";
import { attendanceOpen, TRIPOLI } from "@/lib/trainer/stats";
import type { SessionRow } from "@/lib/trainer/queries";

/** Sessions with their group, how many marks are recorded, and the attendance link. */
export async function SessionList({
  sessions,
  locale,
  now,
  groupCode,
  recorded,
  trainees,
}: {
  sessions: SessionRow[];
  locale: Locale;
  now: number;
  groupCode: Map<string, string>;
  recorded: Map<string, number>;
  trainees: Map<string, number>;
}) {
  const [t, format] = await Promise.all([getTranslations("Trainer.sessions"), getFormatter()]);
  return (
    <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white text-sm">
      {sessions.map((s) => {
        const open = attendanceOpen(s, now);
        const done = recorded.get(s.id) ?? 0;
        const total = trainees.get(s.group_id) ?? 0;
        return (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex min-w-0 flex-col">
              <span className="font-semibold">
                {format.dateTime(new Date(s.starts_at), {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: TRIPOLI,
                })}
                {" – "}
                {format.dateTime(new Date(s.ends_at), { timeStyle: "short", timeZone: TRIPOLI })}
              </span>
              <span className="text-muted">
                {[groupCode.get(s.group_id), pick(s, "title", locale), pick(s, "location", locale)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {open ? (
                <span className="text-xs text-muted" data-testid="recorded">
                  {t("recorded", { done, total })}
                </span>
              ) : null}
              <Link href={`/trainer/sessions/view?id=${s.id}`} className="text-sm font-semibold">
                {open ? (done > 0 ? t("editAttendance") : t("takeAttendance")) : t("details")}
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
